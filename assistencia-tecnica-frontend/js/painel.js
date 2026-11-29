const TITULO_PADRAO = 'Painel | Assistência Técnica';

function montarMenu() {
  const link = (chave, icone, rotulo) => `<li class="nav-item">
    <a class="nav-link" href="#${chave}" data-aba="${chave}"><i class="bi ${icone}" aria-hidden="true"></i><span>${rotulo}</span></a>
  </li>`;

  const itens = Object.entries(RECURSOS)
    .filter(([, r]) => r.ver.includes(usuario.perfil))
    .map(([chave, r]) => link(chave, r.icone, r.menu));
  if (podeGerenciar()) itens.splice(1, 0, link('resumo', 'bi-speedometer2', 'Resumo'));
  itens.push(link('conta', 'bi-person-circle', 'Minha conta'));

  $('abas').innerHTML = itens.join('');
  mostrarUsuario();
}

function mostrarTela(tela) {
  $('tela-lista').hidden = tela !== 'lista';
  $('tela-detalhe').hidden = tela !== 'detalhe';
  $('tela-conta').hidden = tela !== 'conta';
  $('canais').hidden = true;
  $('chave-lado').hidden = true;
  $('trilha').hidden = true;
  $('topo-acoes').hidden = true;
  $('topo-acoes').innerHTML = '';
  $('topo-selos').innerHTML = '';
  $('novo').hidden = true;
  $('voltar').hidden = true;
  document.title = TITULO_PADRAO;
}

function prepararDetalhe({ titulo, voltar }) {
  mostrarTela('detalhe');
  $('titulo').textContent = titulo;
  if (voltar) {
    $('voltar').hidden = false;
    $('voltar').href = voltar[0];
    $('voltar-texto').textContent = voltar[1];
  }
}

function mostrarErroDetalhe(erro, voltarPara) {
  $('titulo').textContent = erro.response?.status === 404 ? 'Registro não encontrado' : 'Não foi possível carregar';
  $('tela-detalhe').innerHTML = `<div class="quadro"><div class="aviso-vazio aviso-erro">
    <strong>${esc(mensagemErro(erro))}</strong>
    <a class="btn btn-tecla" href="${esc(voltarPara)}">Voltar</a>
  </div></div>`;
}

function marcarMenu(aba) {
  $('abas').querySelectorAll('.nav-link').forEach(link => {
    const ativa = link.dataset.aba === aba;
    link.classList.toggle('active', ativa);
    if (ativa) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  bootstrap.Collapse.getInstance($('menu'))?.hide();
}

function navegar() {
  const [rota, id] = location.hash.slice(1).split('/');
  const permitidas = [...$('abas').querySelectorAll('[data-aba]')].map(a => a.dataset.aba);
  cargaAtual++;
  estadoLista.aba = null;
  gavetaRegistro.hide();

  if (rota === 'ordem' && id) {
    marcarMenu('ordens');
    abrirOrdem(id);
    return;
  }
  if (rota === 'cliente' && id && permitidas.includes('clientes')) {
    marcarMenu('clientes');
    abrirFichaCliente(id);
    return;
  }

  const aba = permitidas.includes(rota) ? rota : permitidas[0];
  marcarMenu(aba);
  if (aba === 'conta') abrirConta();
  else if (aba === 'resumo') abrirResumo();
  else abrirLista(aba);
}

function recarregarTela() {
  const [rota, id] = location.hash.slice(1).split('/');
  if (rota === 'cliente' && id) abrirFichaCliente(id);
  else if (estadoLista.aba) carregarLista();
}

async function iniciar() {
  if (!sessao.token || !usuario) {
    sessao.limpar();
    location.replace('index.html');
    return;
  }

  try {
    const { data } = await api.get('/login/v1');
    usuario = { id: data._id ?? data.id, nome: data.nome, perfil: data.perfil };
    sessao.salvar(sessao.token, usuario);
  } catch (erro) {
    if (erro.response?.status === 401) return;
    avisar(mensagemErro(erro), 'erro');
  }

  montarMenu();
  window.addEventListener('hashchange', navegar);
  navegar();
}

iniciar();
