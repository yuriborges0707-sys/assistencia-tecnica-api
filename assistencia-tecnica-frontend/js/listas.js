const POR_PAGINA = 15;
const totaisAnteriores = {};
const estadoLista = {
  aba: null,
  lado: 'andamento',
  canal: '',
  pagina: 1,
  busca: '',
  registros: [],
  total: 0,
  paginas: 1,
  totais: null
};

const recursoAtual = () => RECURSOS[estadoLista.aba];
const canalAtivo = r => r.canais().find(c => c.id === estadoLista.canal) ?? r.canais()[0];
const podeEditarRecurso = r => r.editar.includes(usuario.perfil);

function linhaAviso(titulo, texto = '', botao = '', classe = '') {
  return `<tr class="linha-aviso"><td colspan="${recursoAtual().colunas.length + 1}">
    <div class="aviso-vazio ${classe}"><strong>${esc(titulo)}</strong>${texto ? `<span>${esc(texto)}</span>` : ''}${botao}</div>
  </td></tr>`;
}

function linhasEsqueleto() {
  const larguras = ['45%', '80%', '70%', '60%', '75%', '50%', '40%'];
  const celulas = recursoAtual().colunas.map((c, i) =>
    `<td data-rotulo="${esc(c.rotulo)}" class="${i === 0 ? 'principal' : ''}"><span class="esqueleto" style="--largura:${larguras[i]}"></span></td>`).join('');
  return `<tr aria-hidden="true">${celulas}<td class="acoes"><span class="esqueleto ms-auto" style="--largura:5rem"></span></td></tr>`.repeat(5);
}

function abrirLista(aba) {
  const r = RECURSOS[aba];
  Object.assign(estadoLista, {
    aba, lado: 'andamento', canal: '', pagina: 1, busca: '', registros: [], total: 0, paginas: 1, totais: null
  });

  mostrarTela('lista');
  $('titulo').textContent = r.titulo;
  $('novo').hidden = !r.abrirNovo && !r.campos && !r.montarCampos ? true : !podeEditarRecurso(r);
  $('novo-texto').textContent = r.novo;
  $('canais').hidden = false;
  $('chave-lado').hidden = aba !== 'ordens';
  $('busca-texto').value = '';
  $('busca-texto').placeholder = r.dicaBusca;
  $('limpar-busca').hidden = true;
  $('cabecalho').innerHTML = r.colunas.map(c =>
    `<th scope="col" class="${c.classe?.includes('text-end') ? 'text-end' : ''}">${esc(c.rotulo)}</th>`).join('')
    + '<th scope="col" class="text-end">Ações</th>';
  marcarLado();
  carregarLista();
}

function marcarLado() {
  $('chave-lado').querySelectorAll('[data-lado]').forEach(botao => {
    botao.setAttribute('aria-pressed', String(botao.dataset.lado === estadoLista.lado));
  });
}

async function totaisPadrao(r) {
  const canais = r.canais();
  const respostas = await Promise.all(canais.map(c => api.get(r.url, { params: { ...c.params, limite: 1 } })));
  return Object.fromEntries(canais.map((c, i) => [c.id, Number(respostas[i].headers['x-total-count'] ?? 0)]));
}

async function carregarLista() {
  const r = recursoAtual();
  const carga = ++cargaAtual;

  if (!estadoLista.registros.length) {
    $('linhas').innerHTML = linhasEsqueleto();
    $('resumo').textContent = 'Carregando...';
    desenharCanais();
  }

  try {
    const params = {
      pagina: estadoLista.pagina,
      limite: POR_PAGINA,
      ...canalAtivo(r).params,
      ...(estadoLista.busca && { busca: estadoLista.busca })
    };
    const [resposta, totais] = await Promise.all([
      api.get(r.url, { params }),
      r.totais ? r.totais() : totaisPadrao(r)
    ]);
    if (carga !== cargaAtual) return;

    estadoLista.total = Number(resposta.headers['x-total-count'] ?? resposta.data.length);
    estadoLista.paginas = Number(resposta.headers['x-total-pages'] ?? 1);
    if (!resposta.data.length && estadoLista.pagina > 1) {
      estadoLista.pagina = Math.max(1, estadoLista.paginas);
      carregarLista();
      return;
    }

    estadoLista.registros = resposta.data;
    estadoLista.totais = totais;
    desenharCanais();
    desenharTabela();
  } catch (erro) {
    if (carga !== cargaAtual) return;
    $('resumo').textContent = '';
    $('paginacao').hidden = true;
    $('linhas').innerHTML = linhaAviso(mensagemErro(erro), 'Verifique a conexão e tente de novo.',
      '<button class="btn btn-tecla" type="button" data-acao="recarregar">Tentar novamente</button>', 'aviso-erro');
  }
}

function desenharCanais() {
  const r = recursoAtual();
  const lista = r.canais();
  const carregando = !estadoLista.totais;
  $('canais').style.setProperty('--colunas', lista.length);
  $('canais').innerHTML = lista.map(c => {
    const total = estadoLista.totais?.[c.id] ?? 0;
    const chave = `${estadoLista.aba}:${estadoLista.lado}:${c.id}`;
    const mudou = !carregando && chave in totaisAnteriores && totaisAnteriores[chave] !== total;
    if (!carregando) totaisAnteriores[chave] = total;

    return `<button type="button" class="canal" data-canal="${esc(c.id)}" data-total="${total}"
        ${c.led ? `data-led="${esc(c.led)}"` : ''} aria-pressed="false" aria-label="${esc(c.rotulo)}: ${carregando ? 'carregando' : total}">
      <span class="canal-rotulo">${c.led ? '<span class="led"></span>' : ''}${esc(c.rotulo)}</span>
      <span class="leitura" aria-hidden="true">
        <span class="leitura-fundo">888</span>
        <span class="leitura-valor${mudou ? ' mudou' : ''}">${carregando ? '--' : Math.min(total, 999)}</span>
      </span>
    </button>`;
  }).join('');
  marcarCanais();
}

function marcarCanais() {
  $('canais').querySelectorAll('[data-canal]').forEach(botao => {
    const ativo = botao.dataset.canal === estadoLista.canal;
    botao.setAttribute('aria-pressed', String(ativo));
    botao.classList.toggle('aceso', Number(botao.dataset.total) > 0 && (estadoLista.canal === '' || ativo));
  });
}

function desenharTabela() {
  const r = recursoAtual();
  const { registros, total, pagina, paginas, busca } = estadoLista;

  $('resumo').textContent = `${total} ${total === 1 ? r.singular : r.plural}${busca ? ` para "${busca}"` : ''}`;
  $('paginacao').hidden = paginas <= 1;
  $('paginacao-texto').textContent = `Página ${pagina} de ${paginas}`;
  $('pagina-anterior').disabled = pagina <= 1;
  $('pagina-proxima').disabled = pagina >= paginas;

  if (!registros.length) {
    if (busca) {
      $('linhas').innerHTML = linhaAviso(`Nada encontrado para "${busca}".`, 'Confira o texto ou limpe a busca.');
      return;
    }
    const canal = canalAtivo(r);
    const [titulo, texto] = r.vazio(canal);
    const podeCriar = !canal.id && estadoLista.lado === 'andamento' && !$('novo').hidden;
    const botao = podeCriar
      ? `<button class="btn btn-acao" type="button" data-acao="novo"><i class="bi bi-plus-lg" aria-hidden="true"></i>${esc(r.novo)}</button>`
      : '';
    $('linhas').innerHTML = linhaAviso(titulo, texto, botao);
    return;
  }

  $('linhas').innerHTML = registros.map(item => `<tr>
    ${r.colunas.map((c, i) => `<td class="${c.classe ?? ''} ${i === 0 ? 'principal' : ''}" data-rotulo="${esc(c.rotulo)}">${c.html(item)}</td>`).join('')}
    <td class="acoes"><div class="acoes-trilho">${r.acoes(item) || '<span class="apagado">-</span>'}</div></td>
  </tr>`).join('');
}

async function abrirFormularioRecurso(r, registro = null) {
  if (r.abrirNovo && !registro) {
    r.abrirNovo();
    return;
  }

  let campos;
  try {
    campos = r.montarCampos ? await r.montarCampos(registro) : r.campos;
  } catch (erro) {
    avisar(mensagemErro(erro), 'erro');
    return;
  }

  abrirFormulario({
    titulo: registro ? `Editar ${r.singular}` : r.novo,
    campos: registro ? campos.filter(c => !c.soNovo) : campos,
    registro,
    aoAlterar: r.aoAlterar,
    salvar: dados => (registro ? api.put(`${r.url}/${registro._id}`, dados) : api.post(r.url, dados)),
    depois() {
      avisar(registro ? 'Alterações salvas.' : 'Registro criado.');
      recarregarTela();
    }
  });
}

function pedirExclusao(r, item) {
  confirmar({
    titulo: `Excluir ${r.singular}`,
    texto: `Excluir ${r.nomeDe(item)}? Esta ação não pode ser desfeita.`,
    rotulo: 'Excluir',
    perigo: true
  }, async () => {
    await api.delete(`${r.url}/${item._id}`);
    avisar('Registro excluído.');
    recarregarTela();
  });
}

function abrirMovimento(peca) {
  abrirFormulario({
    titulo: `Movimentar ${peca.nome}`,
    textoSalvar: 'Registrar',
    campos: [
      { nome: 'tipo', rotulo: 'Tipo', tipo: 'select', largura: 'col-sm-6', opcoes: opcoesDe(TIPOS_MOVIMENTO), padrao: 'ENTRADA', valor: 'ENTRADA' },
      { nome: 'quantidade', rotulo: 'Quantidade', tipo: 'number', inteiro: true, required: true, min: 0, max: 999999, step: '1', largura: 'col-sm-6',
        ajuda: `Saldo atual: ${peca.estoque}. No ajuste, informe o saldo final.` },
      { nome: 'motivo', rotulo: 'Motivo', maximo: 200, required: () => $('campo-tipo')?.value !== 'ENTRADA' }
    ],
    extraHtml: '<div id="historico-movimentos" class="movimentos"><p class="apagado mb-0">Carregando movimentações...</p></div>',
    salvar: dados => api.patch(`/peca/v1/${peca._id}/estoque`, { ...dados, motivo: dados.motivo || undefined }),
    depois() {
      avisar('Estoque atualizado.');
      carregarLista();
    }
  });
  carregarMovimentos(peca._id);
}

async function carregarMovimentos(id) {
  const destino = $('historico-movimentos');
  try {
    const { data } = await api.get(`/peca/v1/${id}/movimentos`);
    if (!destino.isConnected) return;
    destino.innerHTML = data.length
      ? `<h3 class="form-secao">Últimas movimentações</h3><ul class="lista-simples">${data.slice(0, 12).map(m => `<li>
          <span>${esc(TIPOS_MOVIMENTO[m.tipo])} de ${esc(m.quantidade)}${m.ordem?.ordem ? ` · <a href="#ordem/${esc(m.ordem._id)}">OS #${esc(m.ordem.ordem)}</a>` : ''}<small>${esc(m.motivo ?? '')}${m.usuarioNome ? ` · ${esc(m.usuarioNome)}` : ''}</small></span>
          <span class="text-end">Saldo ${esc(m.saldo)}<small>${dataHoraBR(m.createdAt)}</small></span>
        </li>`).join('')}</ul>`
      : '<p class="apagado mb-0">Nenhuma movimentação registrada.</p>';
  } catch {
    destino.innerHTML = '<p class="apagado mb-0">Não foi possível carregar as movimentações.</p>';
  }
}

$('canais').addEventListener('click', evento => {
  const botao = evento.target.closest('[data-canal]');
  if (!botao || !estadoLista.aba) return;
  estadoLista.canal = botao.dataset.canal;
  estadoLista.pagina = 1;
  marcarCanais();
  carregarLista();
});

$('chave-lado').addEventListener('click', evento => {
  const botao = evento.target.closest('[data-lado]');
  if (!botao || botao.dataset.lado === estadoLista.lado) return;
  Object.assign(estadoLista, { lado: botao.dataset.lado, canal: '', pagina: 1, totais: null, registros: [] });
  marcarLado();
  carregarLista();
});

$('filtros').addEventListener('submit', evento => {
  evento.preventDefault();
  estadoLista.busca = $('busca-texto').value.trim();
  estadoLista.pagina = 1;
  $('limpar-busca').hidden = !estadoLista.busca;
  carregarLista();
});

$('limpar-busca').addEventListener('click', () => {
  estadoLista.busca = '';
  estadoLista.pagina = 1;
  $('busca-texto').value = '';
  $('limpar-busca').hidden = true;
  carregarLista();
  $('busca-texto').focus();
});

$('pagina-anterior').addEventListener('click', () => {
  estadoLista.pagina -= 1;
  carregarLista();
});

$('pagina-proxima').addEventListener('click', () => {
  estadoLista.pagina += 1;
  carregarLista();
});

$('novo').addEventListener('click', () => abrirFormularioRecurso(recursoAtual()));

$('linhas').addEventListener('click', evento => {
  const botao = evento.target.closest('[data-acao]');
  if (!botao) return;
  const { acao, id } = botao.dataset;
  const r = recursoAtual();

  if (acao === 'recarregar') { carregarLista(); return; }
  if (acao === 'novo') { abrirFormularioRecurso(r); return; }

  const item = estadoLista.registros.find(registro => registro._id === id);
  if (!item) return;
  if (acao === 'editar') abrirFormularioRecurso(r, item);
  else if (acao === 'excluir') pedirExclusao(r, item);
  else r.aoClicar?.(acao, item);
});
