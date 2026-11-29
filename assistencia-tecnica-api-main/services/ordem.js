const Cliente = require('../models/Cliente');
const OrdemServico = require('../models/OrdemServico');
const Peca = require('../models/Peca');
const { ErroApi } = require('../utils/erros');
const { hojeISO } = require('../utils/datas');
const { garantirTecnicoDisponivel } = require('../utils/disponibilidade');
const { sincronizarEstoque } = require('./estoque');
const {
  EM_ANDAMENTO, ROTULO_STATUS, TRANSICOES, STATUS_DO_TECNICO
} = require('../utils/constantes');

const BLOQUEADAS = ['ENTREGUE', 'CANCELADA'];
const idDe = valor => String(valor?._id ?? valor ?? '');
const nadaADesfazer = async () => {};

const registroHistorico = (de, para, observacao, usuario) => ({
  de: de ?? undefined,
  para,
  observacao: observacao ?? undefined,
  usuario: usuario.id,
  usuarioNome: usuario.nome,
  data: new Date()
});

function validarPrevisao(data) {
  if (data && data.toISOString().slice(0, 10) < hojeISO()) {
    const mensagem = 'A previsão de entrega não pode ser uma data passada';
    throw new ErroApi(400, mensagem, { previsaoEntrega: mensagem });
  }
}

async function montarItens(itens) {
  const ids = itens.filter(item => item.peca).map(item => item.peca);
  const pecas = await Peca.find({ _id: { $in: ids } });
  const porId = new Map(pecas.map(peca => [String(peca._id), peca]));

  return itens.map((item, indice) => {
    if (!item.peca) {
      return { descricao: item.descricao, quantidade: item.quantidade, valorUnitario: item.valorUnitario };
    }
    const peca = porId.get(String(item.peca));
    if (!peca) throw new ErroApi(400, 'Peça não encontrada', { [`itens.${indice}.peca`]: 'Peça não encontrada' });
    return {
      peca: peca._id,
      descricao: peca.nome,
      quantidade: item.quantidade,
      valorUnitario: item.valorUnitario ?? peca.preco
    };
  });
}

async function salvarComEstoque(ordem, desfazer) {
  try {
    await ordem.save();
  } catch (e) {
    await desfazer();
    throw e;
  }
  return ordem.populate('cliente tecnico');
}

async function criar(dados, usuario) {
  validarPrevisao(dados.previsaoEntrega);
  if (!(await Cliente.exists({ _id: dados.cliente }))) {
    throw new ErroApi(400, 'Cliente não encontrado', { cliente: 'Cliente não encontrado' });
  }
  if (dados.tecnico) await garantirTecnicoDisponivel(dados.tecnico);

  const itens = await montarItens(dados.itens ?? []);
  const ordem = new OrdemServico({
    ...dados,
    itens,
    status: 'ABERTA',
    historico: [registroHistorico(null, 'ABERTA', 'Ordem aberta', usuario)]
  });
  await ordem.validate();

  const desfazer = await sincronizarEstoque([], ordem.itens, {
    motivo: 'Uso em ordem de serviço', ordem: ordem._id, usuario
  });
  return salvarComEstoque(ordem, desfazer);
}

async function atualizar(ordem, dados, usuario) {
  if (BLOQUEADAS.includes(ordem.status)) {
    throw new ErroApi(409, `Ordem ${ROTULO_STATUS[ordem.status].toLowerCase()} não pode ser editada`);
  }

  if ('tecnico' in dados) {
    if (!dados.tecnico && ordem.status === 'EM_REPARO') {
      const mensagem = 'Uma ordem em reparo precisa de um técnico';
      throw new ErroApi(409, mensagem, { tecnico: mensagem });
    }
    if (dados.tecnico && idDe(ordem.tecnico) !== dados.tecnico && EM_ANDAMENTO.includes(ordem.status)) {
      await garantirTecnicoDisponivel(dados.tecnico, ordem._id);
    }
  }

  const previsaoAtual = ordem.previsaoEntrega?.getTime();
  if (dados.previsaoEntrega && dados.previsaoEntrega.getTime() !== previsaoAtual) {
    validarPrevisao(dados.previsaoEntrega);
  }

  const itensAnteriores = ordem.itens.map(item => ({ peca: item.peca, quantidade: item.quantidade }));
  const { itens, ...resto } = dados;
  ordem.set(resto);
  if (itens) ordem.itens = await montarItens(itens);
  await ordem.validate();

  if (ordem.valor < ordem.valorPago) {
    throw new ErroApi(409, 'O total não pode ficar abaixo do valor já recebido');
  }

  const desfazer = itens
    ? await sincronizarEstoque(itensAnteriores, ordem.itens, {
      motivo: 'Alteração em ordem de serviço', ordem: ordem._id, usuario
    })
    : nadaADesfazer;
  return salvarComEstoque(ordem, desfazer);
}

async function mudarStatus(ordem, para, observacao, usuario) {
  const de = ordem.status;

  if (usuario.perfil === 'tecnico' && !STATUS_DO_TECNICO.includes(para)) {
    throw new ErroApi(403, 'Técnico não pode definir este status');
  }
  if (!TRANSICOES[de]?.includes(para)) {
    throw new ErroApi(409, `Não é possível passar de ${ROTULO_STATUS[de]} para ${ROTULO_STATUS[para]}`);
  }
  if (para === 'EM_REPARO' && !ordem.tecnico) {
    throw new ErroApi(409, 'Atribua um técnico antes de iniciar o reparo');
  }
  if (para === 'CANCELADA') {
    if (!observacao) {
      throw new ErroApi(400, 'Informe o motivo do cancelamento', { observacao: 'Informe o motivo do cancelamento' });
    }
    if (ordem.valorPago > 0) throw new ErroApi(409, 'Estorne os pagamentos antes de cancelar a ordem');
  }
  if (para === 'ENTREGUE' && ordem.saldo > 0) {
    throw new ErroApi(409, 'Registre o pagamento do saldo antes de entregar');
  }
  if (EM_ANDAMENTO.includes(para) && !EM_ANDAMENTO.includes(de) && ordem.tecnico) {
    await garantirTecnicoDisponivel(idDe(ordem.tecnico), ordem._id);
  }

  let desfazer = nadaADesfazer;
  if (para === 'CANCELADA') {
    desfazer = await sincronizarEstoque(ordem.itens, [], { motivo: 'Ordem cancelada', ordem: ordem._id, usuario });
  } else if (de === 'CANCELADA') {
    desfazer = await sincronizarEstoque([], ordem.itens, { motivo: 'Ordem reaberta', ordem: ordem._id, usuario });
  }

  ordem.status = para;
  if (para === 'CONCLUIDA') ordem.dataConclusao = new Date();
  if (para === 'ENTREGUE') ordem.dataEntrega = new Date();
  if (para === 'CANCELADA') ordem.dataCancelamento = new Date();
  if (EM_ANDAMENTO.includes(para)) {
    ordem.dataConclusao = undefined;
    ordem.dataCancelamento = undefined;
  }
  ordem.historico.push(registroHistorico(de, para, observacao, usuario));

  return salvarComEstoque(ordem, desfazer);
}

async function atualizarLaudo(ordem, dados) {
  if (BLOQUEADAS.includes(ordem.status)) {
    throw new ErroApi(409, `Ordem ${ROTULO_STATUS[ordem.status].toLowerCase()} não pode ser editada`);
  }
  ordem.set(dados);
  return salvarComEstoque(ordem, nadaADesfazer);
}

async function registrarPagamento(ordem, { valor, forma, observacao }, usuario) {
  if (ordem.status === 'CANCELADA') throw new ErroApi(409, 'Ordem cancelada não recebe pagamento');
  if (ordem.saldo === 0) throw new ErroApi(409, 'Esta ordem não tem saldo a receber');
  if (valor > ordem.saldo) {
    const mensagem = 'O valor é maior que o saldo da ordem';
    throw new ErroApi(400, mensagem, { valor: mensagem });
  }

  ordem.pagamentos.push({
    valor,
    forma,
    observacao: observacao ?? undefined,
    usuario: usuario.id,
    usuarioNome: usuario.nome
  });
  return salvarComEstoque(ordem, nadaADesfazer);
}

async function estornarPagamento(ordem, pagamentoId) {
  if (ordem.status === 'ENTREGUE') throw new ErroApi(409, 'Ordem entregue não pode ter pagamento estornado');
  const pagamento = ordem.pagamentos.id(pagamentoId);
  if (!pagamento) throw new ErroApi(404, 'Pagamento não encontrado');
  pagamento.deleteOne();
  return salvarComEstoque(ordem, nadaADesfazer);
}

async function excluir(ordem, usuario) {
  if (!['ABERTA', 'CANCELADA'].includes(ordem.status)) {
    throw new ErroApi(409, 'Só é possível excluir ordens abertas ou canceladas');
  }
  if (ordem.pagamentos.length) throw new ErroApi(409, 'Estorne os pagamentos antes de excluir a ordem');

  const desfazer = ordem.status === 'ABERTA'
    ? await sincronizarEstoque(ordem.itens, [], { motivo: 'Ordem excluída', ordem: ordem._id, usuario })
    : nadaADesfazer;

  try {
    await ordem.deleteOne();
  } catch (e) {
    await desfazer();
    throw e;
  }
}

module.exports = {
  criar, atualizar, mudarStatus, atualizarLaudo, registrarPagamento, estornarPagamento, excluir
};
