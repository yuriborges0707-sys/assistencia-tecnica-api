const Peca = require('../models/Peca');
const MovimentoEstoque = require('../models/MovimentoEstoque');
const { ErroApi, naoEncontrado } = require('../utils/erros');

function quantidadePorPeca(itens) {
  const mapa = new Map();
  for (const item of itens) {
    if (!item.peca) continue;
    const id = String(item.peca);
    mapa.set(id, (mapa.get(id) ?? 0) + item.quantidade);
  }
  return mapa;
}

async function registrar(peca, tipo, quantidade, { motivo, ordem, usuario }) {
  await MovimentoEstoque.create({
    peca: peca._id,
    tipo,
    quantidade,
    saldo: peca.estoque,
    motivo,
    ordem,
    usuario: usuario?.id,
    usuarioNome: usuario?.nome
  });
}

async function alterarSaldo(id, variacao, contexto) {
  const filtro = variacao < 0 ? { _id: id, estoque: { $gte: -variacao } } : { _id: id };
  const peca = await Peca.findOneAndUpdate(filtro, { $inc: { estoque: variacao } }, { new: true });

  if (!peca) {
    if (variacao > 0) return;
    const existente = await Peca.findById(id).select('nome estoque');
    if (!existente) throw new ErroApi(400, 'Peça não encontrada');
    throw new ErroApi(409, `Estoque insuficiente de ${existente.nome}: disponível ${existente.estoque}`);
  }

  await registrar(peca, variacao < 0 ? 'SAIDA' : 'ENTRADA', Math.abs(variacao), contexto);
}

async function sincronizarEstoque(anteriores, novos, contexto) {
  const antes = quantidadePorPeca(anteriores);
  const depois = quantidadePorPeca(novos);
  const aplicados = [];

  const desfazer = async () => {
    for (const [id, variacao] of aplicados.reverse()) {
      await alterarSaldo(id, -variacao, { ...contexto, motivo: 'Operação desfeita' });
    }
  };

  try {
    for (const id of new Set([...antes.keys(), ...depois.keys()])) {
      const variacao = (antes.get(id) ?? 0) - (depois.get(id) ?? 0);
      if (!variacao) continue;
      await alterarSaldo(id, variacao, contexto);
      aplicados.push([id, variacao]);
    }
  } catch (e) {
    await desfazer();
    throw e;
  }

  return desfazer;
}

async function movimentarManual(id, { tipo, quantidade, motivo }, usuario) {
  const contexto = { motivo: motivo ?? undefined, usuario };

  if (tipo === 'AJUSTE') {
    const peca = await Peca.findByIdAndUpdate(id, { estoque: quantidade }, { new: true });
    if (!peca) throw naoEncontrado();
    await registrar(peca, 'AJUSTE', quantidade, contexto);
    return peca;
  }

  if (!(await Peca.exists({ _id: id }))) throw naoEncontrado();
  await alterarSaldo(id, tipo === 'ENTRADA' ? quantidade : -quantidade, contexto);
  return Peca.findById(id);
}

module.exports = { sincronizarEstoque, movimentarManual, registrar };
