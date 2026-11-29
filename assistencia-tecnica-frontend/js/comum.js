const $ = id => document.getElementById(id);

const esc = valor => String(valor ?? '').replace(/[&<>"']/g, c => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));
const ouTraco = valor => (valor === undefined || valor === null || valor === '' ? '-' : esc(valor));
const moeda = valor => Number(valor ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const FUSO = 'America/Sao_Paulo';
const dataBR = valor => (valor ? new Date(valor).toLocaleDateString('pt-BR', { timeZone: FUSO }) : '-');
const dataHoraBR = valor => (valor
  ? new Date(valor).toLocaleString('pt-BR', { timeZone: FUSO, dateStyle: 'short', timeStyle: 'short' })
  : '-');
const dataParaInput = valor => (valor ? new Date(valor).toISOString().slice(0, 10) : '');
const hojeISO = () => new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);

const STATUS = {
  ABERTA: 'Aberta',
  EM_ANALISE: 'Em análise',
  AGUARDANDO_PECA: 'Aguardando peça',
  EM_REPARO: 'Em reparo',
  CONCLUIDA: 'Concluída',
  ENTREGUE: 'Entregue',
  CANCELADA: 'Cancelada'
};
const EM_ANDAMENTO = ['ABERTA', 'EM_ANALISE', 'AGUARDANDO_PECA', 'EM_REPARO'];
const ENCERRADAS = ['CONCLUIDA', 'ENTREGUE', 'CANCELADA'];
const ETAPAS = ['ABERTA', 'EM_ANALISE', 'AGUARDANDO_PECA', 'EM_REPARO', 'CONCLUIDA', 'ENTREGUE'];
const TRANSICOES = {
  ABERTA: ['EM_ANALISE', 'CANCELADA'],
  EM_ANALISE: ['AGUARDANDO_PECA', 'EM_REPARO', 'CANCELADA'],
  AGUARDANDO_PECA: ['EM_REPARO', 'CANCELADA'],
  EM_REPARO: ['AGUARDANDO_PECA', 'CONCLUIDA', 'CANCELADA'],
  CONCLUIDA: ['ENTREGUE', 'EM_REPARO'],
  ENTREGUE: [],
  CANCELADA: ['ABERTA']
};
const STATUS_DO_TECNICO = ['EM_ANALISE', 'AGUARDANDO_PECA', 'EM_REPARO', 'CONCLUIDA'];
const PROXIMO_STATUS = {
  ABERTA: 'EM_ANALISE',
  EM_ANALISE: 'EM_REPARO',
  AGUARDANDO_PECA: 'EM_REPARO',
  EM_REPARO: 'CONCLUIDA',
  CONCLUIDA: 'ENTREGUE'
};
const ACAO_STATUS = {
  ABERTA: { rotulo: 'Reabrir ordem', icone: 'bi-arrow-counterclockwise' },
  EM_ANALISE: { rotulo: 'Iniciar análise', icone: 'bi-search' },
  AGUARDANDO_PECA: { rotulo: 'Aguardar peça', icone: 'bi-hourglass-split' },
  EM_REPARO: { rotulo: 'Iniciar reparo', icone: 'bi-tools' },
  CONCLUIDA: { rotulo: 'Concluir', icone: 'bi-check-lg' },
  ENTREGUE: { rotulo: 'Entregar', icone: 'bi-box-seam' },
  CANCELADA: { rotulo: 'Cancelar ordem', icone: 'bi-x-circle' }
};
const PRIORIDADES = { BAIXA: 'Baixa', NORMAL: 'Normal', ALTA: 'Alta', URGENTE: 'Urgente' };
const FORMAS_PAGAMENTO = {
  DINHEIRO: 'Dinheiro',
  PIX: 'Pix',
  CARTAO_DEBITO: 'Cartão de débito',
  CARTAO_CREDITO: 'Cartão de crédito',
  TRANSFERENCIA: 'Transferência',
  BOLETO: 'Boleto'
};
const SITUACAO_PAGAMENTO = { SEM_VALOR: 'Sem valor', PENDENTE: 'Pendente', PARCIAL: 'Parcial', PAGO: 'Pago' };
const PERFIS = { admin: 'Administrador', atendente: 'Atendente', tecnico: 'Técnico' };
const TIPOS_MOVIMENTO = { ENTRADA: 'Entrada', SAIDA: 'Saída', AJUSTE: 'Ajuste' };

let usuario = sessao.usuario;
let cargaAtual = 0;

const podeGerenciar = () => ['admin', 'atendente'].includes(usuario.perfil);
const ehAdmin = () => usuario.perfil === 'admin';

function acaoDaTransicao(de, para) {
  if (de === 'AGUARDANDO_PECA' && para === 'EM_REPARO') return { rotulo: 'Retomar reparo', icone: 'bi-tools' };
  if (de === 'CONCLUIDA' && para === 'EM_REPARO') return { rotulo: 'Voltar para reparo', icone: 'bi-arrow-counterclockwise' };
  return ACAO_STATUS[para];
}

function transicoesPermitidas(status) {
  return (TRANSICOES[status] ?? []).filter(para => usuario.perfil !== 'tecnico' || STATUS_DO_TECNICO.includes(para));
}

function proximaEtapa(status) {
  const para = PROXIMO_STATUS[status];
  return para && transicoesPermitidas(status).includes(para) ? para : null;
}

const selo = (led, texto) => `<span class="status"><span class="led" data-led="${esc(led)}"></span>${esc(texto)}</span>`;
const seloStatus = s => selo(s, STATUS[s] ?? s);
const dupla = (titulo, detalhe) => `<span class="dupla">
  <strong title="${esc(titulo)}">${ouTraco(titulo)}</strong>
  ${detalhe ? `<small title="${esc(detalhe)}">${esc(detalhe)}</small>` : ''}
</span>`;
const rotuloMovel = (icone, texto) => `<span class="rotulo-movel"><i class="bi ${icone}" aria-hidden="true"></i><span class="visually-hidden">${texto}:</span></span>`;
const botaoIcone = (acao, id, icone, rotulo, classe = '') => `<button type="button" class="btn btn-tecla btn-icone ${classe}" data-acao="${acao}" data-id="${esc(id)}" aria-label="${esc(rotulo)}" title="${esc(rotulo)}"><i class="bi ${icone}" aria-hidden="true"></i></button>`;
const linkIcone = (href, icone, rotulo) => `<a class="btn btn-tecla btn-icone" href="${esc(href)}" aria-label="${esc(rotulo)}" title="${esc(rotulo)}"><i class="bi ${icone}" aria-hidden="true"></i></a>`;

const modalConfirmar = new bootstrap.Modal($('modal-confirmar'));
const toast = new bootstrap.Toast($('aviso'), { delay: 4000 });
let confirmacao = null;

function avisar(texto, tipo = 'ok') {
  $('aviso-led').dataset.led = tipo;
  $('aviso-texto').textContent = texto;
  toast.show();
}

function confirmar({ titulo, texto, rotulo, perigo = false, observacao = null }, acao) {
  confirmacao = { acao, observacao };
  $('confirmar-titulo').textContent = titulo;
  $('confirmar-texto').textContent = texto;
  $('confirmar-ok').textContent = rotulo;
  $('confirmar-ok').className = `btn ${perigo ? 'btn-perigo' : 'btn-acao'}`;
  $('confirmar-campo').hidden = !observacao;
  $('confirmar-observacao').value = '';
  limparErro($('confirmar-observacao'));
  if (observacao) $('confirmar-rotulo').textContent = observacao.rotulo;
  modalConfirmar.show();
}

$('modal-confirmar').addEventListener('shown.bs.modal', () => {
  if (confirmacao?.observacao) $('confirmar-observacao').focus();
});

$('confirmar-observacao').addEventListener('input', evento => limparErro(evento.target));

$('confirmar-ok').addEventListener('click', async () => {
  if (!confirmacao) return;
  const { acao, observacao } = confirmacao;
  const texto = $('confirmar-observacao').value.trim();

  if (observacao?.obrigatoria && !texto) {
    marcarErro($('confirmar-observacao'), 'Campo obrigatório');
    $('confirmar-observacao').focus();
    return;
  }

  $('confirmar-ok').disabled = true;
  try {
    await acao(texto);
  } catch (erro) {
    avisar(mensagemErro(erro), 'erro');
  } finally {
    $('confirmar-ok').disabled = false;
    modalConfirmar.hide();
  }
});

function pedirMudancaStatus(ordem, para, depois) {
  const cancelando = para === 'CANCELADA';
  const { rotulo } = acaoDaTransicao(ordem.status, para);
  confirmar({
    titulo: `${rotulo} · OS #${ordem.ordem}`,
    texto: `${ordem.equipamento}: ${STATUS[ordem.status]} para ${STATUS[para]}.`,
    rotulo,
    perigo: cancelando,
    observacao: {
      rotulo: cancelando ? 'Motivo do cancelamento' : 'Observação (opcional)',
      obrigatoria: cancelando
    }
  }, async observacao => {
    const { data } = await api.patch(`/ordem/v1/${ordem._id}/status`, {
      status: para,
      ...(observacao && { observacao })
    });
    avisar(`OS #${data.ordem}: ${STATUS[data.status]}.`);
    depois(data);
  });
}
