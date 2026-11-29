function mostrarUsuario() {
  $('usuario-logado').innerHTML = `<span class="usuario-nome">${esc(usuario.nome)}</span>
    <span class="usuario-perfil">${esc(PERFIS[usuario.perfil] ?? usuario.perfil)}</span>`;
}

async function abrirConta() {
  mostrarTela('conta');
  $('titulo').textContent = 'Minha conta';
  $('conta-alerta').hidden = true;
  $('form-conta').reset();
  limparErros($('form-conta'));
  try {
    const { data } = await api.get('/login/v1');
    $('conta-nome').value = data.nome;
    $('conta-email').value = data.email;
  } catch (erro) {
    $('conta-alerta').textContent = mensagemErro(erro);
    $('conta-alerta').hidden = false;
  }
}

$('form-conta').addEventListener('input', evento => limparErro(evento.target));

$('form-conta').addEventListener('submit', async evento => {
  evento.preventDefault();
  const form = evento.target;
  const botao = form.querySelector('[type="submit"]');
  const novaSenha = $('conta-senha').value;

  const valido = validarCampos(form, {
    'conta-nome': { required: true, maximo: 120 },
    'conta-email': { required: true, tipo: 'email' },
    'conta-senha-atual': { required: !!novaSenha },
    'conta-senha': { minimo: 6, maximo: 72 }
  });
  if (!valido) return;

  const dados = { nome: $('conta-nome').value.trim(), email: $('conta-email').value.trim() };
  if (novaSenha) {
    dados.senha = novaSenha;
    dados.senhaAtual = $('conta-senha-atual').value;
  }

  $('conta-alerta').hidden = true;
  botao.disabled = true;
  try {
    const { data } = await api.put('/login/v1', dados);
    usuario = { ...usuario, nome: data.nome };
    sessao.salvar(sessao.token, usuario);
    mostrarUsuario();
    $('conta-senha').value = '';
    $('conta-senha-atual').value = '';
    avisar('Conta atualizada.');
  } catch (erro) {
    if (!aplicarErrosApi(form, erro)) {
      $('conta-alerta').textContent = mensagemErro(erro);
      $('conta-alerta').hidden = false;
    }
  } finally {
    botao.disabled = false;
  }
});

$('excluir-conta').addEventListener('click', () => {
  confirmar({
    titulo: 'Excluir conta',
    texto: 'Excluir sua conta? Você perderá o acesso ao sistema.',
    rotulo: 'Excluir conta',
    perigo: true
  }, async () => {
    await api.delete('/login/v1');
    sessao.limpar();
    location.replace('index.html');
  });
});

$('sair').addEventListener('click', () => {
  sessao.limpar();
  location.replace('index.html');
});
