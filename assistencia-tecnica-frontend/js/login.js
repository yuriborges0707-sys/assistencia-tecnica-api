if (sessao.token) location.replace('painel.html');

const alerta = document.getElementById('alerta');
const formLogin = document.getElementById('form-login');
const formCadastro = document.getElementById('form-cadastro');
const valor = id => document.getElementById(id).value.trim();

const regrasLogin = {
  'login-email': { required: true, tipo: 'email' },
  'login-senha': { required: true }
};

const regrasCadastro = {
  'cadastro-nome': {
    required: true,
    maximo: 120,
    validar: nome => (nome.split(/\s+/).length < 2 ? 'Informe nome e sobrenome' : '')
  },
  'cadastro-email': { required: true, tipo: 'email' },
  'cadastro-senha': { required: true, minimo: 6, maximo: 72 },
  'cadastro-confirmar': {
    required: true,
    validar: confirmacao => (confirmacao !== valor('cadastro-senha') ? 'As senhas não conferem' : '')
  }
};

async function entrar(email, senha) {
  const { data } = await api.post('/auth/v1/login', { email, senha });
  sessao.salvar(data.token, data.usuario);
  location.replace('painel.html');
}

async function enviar(form, acao) {
  const botao = form.querySelector('[type="submit"]');
  alerta.hidden = true;
  botao.disabled = true;
  try {
    await acao();
  } catch (erro) {
    if (!aplicarErrosApi(form, erro)) {
      alerta.textContent = mensagemErro(erro);
      alerta.hidden = false;
    }
    botao.disabled = false;
  }
}

formLogin.addEventListener('submit', evento => {
  evento.preventDefault();
  if (!validarCampos(formLogin, regrasLogin)) return;
  enviar(formLogin, () => entrar(valor('login-email'), document.getElementById('login-senha').value));
});

formCadastro.addEventListener('submit', evento => {
  evento.preventDefault();
  if (!validarCampos(formCadastro, regrasCadastro)) return;
  const nome = valor('cadastro-nome');
  const email = valor('cadastro-email');
  const senha = document.getElementById('cadastro-senha').value;
  enviar(formCadastro, async () => {
    await api.post('/auth/v1/registrar', { nome, email, senha });
    await entrar(email, senha);
  });
});

document.querySelectorAll('form').forEach(form => {
  form.addEventListener('input', evento => limparErro(evento.target));
});

document.querySelectorAll('[data-bs-toggle="tab"]').forEach(aba => {
  aba.addEventListener('shown.bs.tab', () => { alerta.hidden = true; });
});
