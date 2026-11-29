const gavetaRegistro = new bootstrap.Offcanvas($('modal-registro'));
let formularioAtual = null;
let catalogoPecas = [];
let saldoDisponivel = new Map();

function htmlCampo(c, registro) {
  if (c.tipo === 'titulo') return `<h3 class="form-secao col-12">${esc(c.rotulo)}</h3>`;
  if (c.tipo === 'itens') return htmlItens(registro);

  const id = `campo-${c.nome}`;
  const bruto = c.valor !== undefined ? c.valor : registro?.[c.nome];
  const atual = c.mascara ? MASCARAS[c.mascara](bruto) : (bruto ?? c.padrao ?? '');
  const attrs = [
    c.maximo ? `maxlength="${c.maximo}"` : '',
    c.min !== undefined ? `min="${c.min}"` : '',
    c.max !== undefined ? `max="${c.max}"` : '',
    c.step ? `step="${c.step}"` : '',
    c.autocomplete ? `autocomplete="${c.autocomplete}"` : '',
    c.inputmode ? `inputmode="${c.inputmode}"` : ''
  ].join(' ');
  const ajuda = c.ajuda ? `<div class="form-text">${esc(c.ajuda)}</div>` : '';
  const rotulo = `<label class="form-label" for="${id}">${esc(c.rotulo)}${c.required ? ' <span class="obrigatorio" aria-hidden="true">*</span>' : ''}</label>`;
  const largura = c.largura ?? 'col-12';
  const oculto = c.oculto ? 'hidden' : '';

  if (c.tipo === 'checkbox') {
    const marcado = (registro ? bruto !== false : c.padrao) ? 'checked' : '';
    return `<div class="col-12" data-bloco="${c.nome}" ${oculto}><div class="form-check form-switch">
      <input class="form-check-input" type="checkbox" role="switch" id="${id}" name="${c.nome}" ${marcado}>
      <label class="form-check-label" for="${id}">${esc(c.rotulo)}</label>
    </div></div>`;
  }
  if (c.tipo === 'select') {
    const vazio = c.vazio ? `<option value="">${esc(c.vazio)}</option>` : '';
    const opcoes = c.opcoes.map(o =>
      `<option value="${esc(o.valor)}" ${String(o.valor) === String(atual) ? 'selected' : ''}>${esc(o.texto)}</option>`).join('');
    return `<div class="${largura}" data-bloco="${c.nome}" ${oculto}>${rotulo}<select class="form-select" id="${id}" name="${c.nome}">${vazio}${opcoes}</select>${ajuda}</div>`;
  }
  if (c.tipo === 'textarea') {
    return `<div class="${largura}" data-bloco="${c.nome}" ${oculto}>${rotulo}<textarea class="form-control" id="${id}" name="${c.nome}" rows="2" ${attrs}>${esc(atual)}</textarea>${ajuda}</div>`;
  }
  const valorInput = c.tipo === 'password' ? '' : esc(atual);
  return `<div class="${largura}" data-bloco="${c.nome}" ${oculto}>${rotulo}<input class="form-control" id="${id}" name="${c.nome}" type="${c.tipo ?? 'text'}" value="${valorInput}" ${attrs}>${ajuda}</div>`;
}

function htmlItens(registro) {
  const opcoes = catalogoPecas.map(p =>
    `<option value="${esc(p._id)}">${esc(p.nome)} · ${moeda(p.preco)} · ${saldoDisponivel.get(p._id) ?? p.estoque} em estoque</option>`).join('');
  const linhas = (registro?.itens ?? []).map(linhaItem).join('');
  return `<div class="col-12 itens">
    <div class="itens-adicionar">
      <label class="visually-hidden" for="item-peca">Peça do estoque</label>
      <select class="form-select" id="item-peca"><option value="">Peça do estoque</option>${opcoes}</select>
      <button class="btn btn-tecla" type="button" data-item="peca">Adicionar</button>
      <button class="btn btn-tecla" type="button" data-item="servico">Serviço avulso</button>
    </div>
    <div id="itens-linhas">${linhas}</div>
  </div>`;
}

function linhaItem(item) {
  const pecaId = item.peca ? String(item.peca._id ?? item.peca) : '';
  return `<div class="item-linha" data-peca="${esc(pecaId)}">
    <div class="item-descricao">
      <label class="visually-hidden">Descrição</label>
      <input class="form-control" data-campo="descricao" value="${esc(item.descricao)}" maxlength="160" placeholder="Descrição" ${pecaId ? 'readonly' : ''}>
    </div>
    <div class="item-quantidade">
      <label class="visually-hidden">Quantidade</label>
      <input class="form-control" data-campo="quantidade" type="number" min="1" max="9999" step="1" value="${esc(item.quantidade ?? 1)}" aria-label="Quantidade">
    </div>
    <div class="item-valor">
      <label class="visually-hidden">Valor unitário</label>
      <input class="form-control" data-campo="valorUnitario" type="number" min="0" step="0.01" value="${esc(item.valorUnitario ?? '')}" placeholder="R$" aria-label="Valor unitário">
    </div>
    <button class="btn btn-tecla btn-icone btn-excluir" type="button" data-item="remover" aria-label="Remover item" title="Remover"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
  </div>`;
}

function lerItens() {
  return [...document.querySelectorAll('#itens-linhas .item-linha')].map(linha => {
    const campo = nome => linha.querySelector(`[data-campo="${nome}"]`);
    const pecaId = linha.dataset.peca;
    const quantidade = Number(campo('quantidade').value);
    const valorUnitario = campo('valorUnitario').value === '' ? null : Number(campo('valorUnitario').value);
    return pecaId
      ? { peca: pecaId, quantidade, valorUnitario }
      : { descricao: campo('descricao').value.trim(), quantidade, valorUnitario };
  });
}

function validarItens() {
  const linhas = [...document.querySelectorAll('#itens-linhas .item-linha')];
  const usado = new Map();
  let valido = true;

  for (const linha of linhas) {
    const campo = nome => linha.querySelector(`[data-campo="${nome}"]`);
    const pecaId = linha.dataset.peca;
    const quantidade = Number(campo('quantidade').value);
    const erros = [
      [campo('descricao'), erroDoCampo({ required: true, maximo: 160 }, campo('descricao').value)],
      [campo('quantidade'), erroDoCampo({ required: true, tipo: 'number', inteiro: true, min: 1, max: 9999 }, campo('quantidade').value)],
      [campo('valorUnitario'), erroDoCampo({ required: true, tipo: 'number', min: 0 }, campo('valorUnitario').value)]
    ];

    if (pecaId && !erros[1][1]) {
      usado.set(pecaId, (usado.get(pecaId) ?? 0) + quantidade);
      const disponivel = saldoDisponivel.get(pecaId);
      if (disponivel !== undefined && usado.get(pecaId) > disponivel) erros[1][1] = `Disponível: ${disponivel}`;
    }

    for (const [elemento, mensagem] of erros) {
      if (mensagem) {
        marcarErro(elemento, mensagem);
        valido = false;
      }
    }
  }
  return valido;
}

function atualizarTotalOrdem() {
  const total = $('total-ordem');
  if (!total) return;
  const numero = nome => Number($(`campo-${nome}`)?.value) || 0;
  const itens = lerItens().reduce((soma, item) => soma + (item.quantidade || 0) * (item.valorUnitario || 0), 0);
  const subtotal = numero('maoDeObra') + itens;
  total.textContent = moeda(Math.max(0, subtotal - numero('desconto')));
}

function adicionarPeca() {
  const seletor = $('item-peca');
  const peca = catalogoPecas.find(p => p._id === seletor.value);
  if (!peca) {
    marcarErro(seletor, 'Selecione uma peça');
    return;
  }
  limparErro(seletor);

  const existente = document.querySelector(`#itens-linhas [data-peca="${CSS.escape(peca._id)}"]`);
  if (existente) {
    const quantidade = existente.querySelector('[data-campo="quantidade"]');
    quantidade.value = Number(quantidade.value) + 1;
  } else {
    $('itens-linhas').insertAdjacentHTML('beforeend', linhaItem({
      peca: peca._id, descricao: peca.nome, quantidade: 1, valorUnitario: peca.preco
    }));
  }
  seletor.value = '';
  atualizarTotalOrdem();
}

$('modal-campos').addEventListener('click', evento => {
  const botao = evento.target.closest('[data-item]');
  if (!botao) return;
  if (botao.dataset.item === 'peca') adicionarPeca();
  if (botao.dataset.item === 'servico') {
    $('itens-linhas').insertAdjacentHTML('beforeend', linhaItem({ descricao: '', quantidade: 1 }));
    $('itens-linhas').lastElementChild.querySelector('[data-campo="descricao"]').focus();
  }
  if (botao.dataset.item === 'remover') {
    botao.closest('.item-linha').remove();
    atualizarTotalOrdem();
  }
});

$('modal-campos').addEventListener('input', evento => {
  const campo = evento.target;
  limparErro(campo);
  const regra = formularioAtual?.campos.find(c => c.nome === campo.name);
  if (regra?.mascara) campo.value = MASCARAS[regra.mascara](campo.value);
  atualizarTotalOrdem();
});

$('modal-campos').addEventListener('change', evento => {
  formularioAtual?.aoAlterar?.(evento.target);
});

$('modal-campos').addEventListener('focusout', evento => {
  const campo = evento.target;
  const regra = formularioAtual?.campos.find(c => c.nome === campo.name);
  if (!regra || campo.type === 'checkbox') return;
  const mensagem = erroDoCampo(regraAtiva(regra), campo.value);
  if (mensagem && campo.value.trim()) marcarErro(campo, mensagem);
});

const regraAtiva = c => (typeof c.required === 'function' ? { ...c, required: c.required() } : c);
const campoVisivel = c => !$('modal-campos').querySelector(`[data-bloco="${c.nome}"]`)?.hidden;

async function abrirFormulario({ titulo, campos, registro = null, salvar, depois, pecas = [], aoAlterar, extraHtml = '', textoSalvar = 'Salvar' }) {
  catalogoPecas = pecas;
  saldoDisponivel = new Map(pecas.map(p => [p._id, p.estoque]));
  for (const item of registro?.itens ?? []) {
    if (!item.peca) continue;
    const id = String(item.peca._id ?? item.peca);
    saldoDisponivel.set(id, (saldoDisponivel.get(id) ?? 0) + item.quantidade);
  }

  formularioAtual = { campos, registro, salvar, depois, aoAlterar };
  $('modal-alerta').hidden = true;
  $('modal-titulo').textContent = titulo;
  $('modal-salvar').textContent = textoSalvar;
  $('modal-salvar').dataset.texto = textoSalvar;
  $('modal-campos').innerHTML = campos.map(c => htmlCampo(c, registro)).join('');
  $('modal-extra').innerHTML = extraHtml;
  atualizarTotalOrdem();
  gavetaRegistro.show();
}

$('modal-registro').addEventListener('shown.bs.offcanvas', () => {
  $('modal-campos').querySelector('input:not([readonly]), select, textarea')?.focus();
});

function lerFormulario() {
  const { campos, registro } = formularioAtual;
  const form = $('form-registro');
  const dados = {};

  for (const c of campos) {
    if (c.tipo === 'titulo') continue;
    if (c.tipo === 'itens') {
      dados.itens = lerItens();
      continue;
    }
    if (!campoVisivel(c)) continue;

    const campo = form.elements[c.nome];
    if (c.tipo === 'checkbox') {
      dados[c.nome] = campo.checked;
    } else if (c.tipo === 'password') {
      if (campo.value) dados[c.nome] = campo.value;
    } else {
      const texto = campo.value.trim();
      if (texto) dados[c.nome] = c.tipo === 'number' ? Number(texto) : texto;
      else if (c.valorVazio !== undefined) dados[c.nome] = c.valorVazio;
      else if (registro) dados[c.nome] = null;
    }
  }
  return dados;
}

function validarFormulario() {
  const { campos } = formularioAtual;
  const form = $('form-registro');
  limparErros(form);
  let valido = true;

  for (const c of campos) {
    if (c.tipo === 'titulo') continue;
    if (c.tipo === 'itens') {
      valido = validarItens() && valido;
      continue;
    }
    if (c.tipo === 'checkbox' || !campoVisivel(c)) continue;
    const campo = form.elements[c.nome];
    const mensagem = erroDoCampo(regraAtiva(c), campo.value);
    if (mensagem) {
      marcarErro(campo, mensagem);
      valido = false;
    }
  }

  form.querySelector('.is-invalid')?.focus();
  return valido;
}

function aplicarErrosItens(erro) {
  let aplicou = false;
  for (const [nome, mensagem] of Object.entries(errosDeCampo(erro))) {
    const partes = nome.match(/^itens\.(\d+)\.(\w+)$/);
    if (!partes) continue;
    const linha = document.querySelectorAll('#itens-linhas .item-linha')[Number(partes[1])];
    const campo = linha?.querySelector(`[data-campo="${partes[2]}"]`);
    if (campo) {
      marcarErro(campo, mensagem);
      aplicou = true;
    }
  }
  return aplicou;
}

$('form-registro').addEventListener('submit', async evento => {
  evento.preventDefault();
  if (!formularioAtual || !validarFormulario()) return;

  const { salvar, depois } = formularioAtual;
  const botao = $('modal-salvar');
  $('modal-alerta').hidden = true;
  botao.disabled = true;
  botao.textContent = 'Salvando...';

  try {
    const resultado = await salvar(lerFormulario());
    gavetaRegistro.hide();
    depois?.(resultado);
  } catch (erro) {
    const noCampo = aplicarErrosApi($('form-registro'), erro);
    const noItem = aplicarErrosItens(erro);
    if (!noCampo && !noItem) {
      $('modal-alerta').textContent = mensagemErro(erro);
      $('modal-alerta').hidden = false;
      $('modal-registro').querySelector('.offcanvas-body').scrollTop = 0;
    }
  } finally {
    botao.disabled = false;
    botao.textContent = botao.dataset.texto;
  }
});
