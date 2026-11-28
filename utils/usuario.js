const bcrypt = require('bcryptjs');
const Usuario = require('../models/Usuario');

const PERFIS = ['admin', 'atendente'];

// Dados do usuário que a API mostra (nunca a senha)
const publico = u => ({
  _id: u._id, nome: u.nome, email: u.email, perfil: u.perfil,
  createdAt: u.createdAt, updatedAt: u.updatedAt
});

// true se este usuário é o único admin (não pode ser apagado nem rebaixado,
// senão ninguém mais consegue gerenciar técnicos e usuários)
async function ultimoAdmin(usuario) {
  if (usuario.perfil !== 'admin') return false;
  return (await Usuario.countDocuments({ perfil: 'admin' })) <= 1;
}

// Aplica nome, e-mail e senha vindos do corpo do pedido (só os que foram enviados).
// Devolve um texto de erro (vira 400) ou null se deu tudo certo.
async function aplicarCampos(usuario, { nome, email, senha }) {
  if (nome !== undefined) {
    if (typeof nome !== 'string' || !nome.trim()) return 'Nome inválido';
    usuario.nome = nome;
  }
  if (email !== undefined) {
    if (typeof email !== 'string') return 'E-mail deve ser texto';
    usuario.email = email;
  }
  if (senha !== undefined) {
    if (typeof senha !== 'string' || senha.length < 6) return 'A senha deve ter pelo menos 6 caracteres';
    usuario.senha = await bcrypt.hash(senha, 10);
  }
    // atendente precisa ter nome completo (é o que ele informa no login)
  if (usuario.perfil === 'atendente' && !nomeCompleto(usuario.nome)) {
    return 'O atendente precisa ter nome completo (nome e sobrenome)';
  }
  return null;
}

// Tira acentos, espaços repetidos e maiúsculas, para comparar nomes
const normalizar = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .trim().toLowerCase().replace(/\s+/g, ' ');

// true se o nome informado é o mesmo do cadastro (ignora acentos e maiúsculas)
const mesmoNome = (informado, cadastrado) =>
  normalizar(informado) !== '' && normalizar(informado) === normalizar(cadastrado);

// true se tem pelo menos duas palavras (nome e sobrenome)
const nomeCompleto = nome => typeof nome === 'string' && nome.trim().split(/\s+/).length >= 2;

module.exports = { PERFIS, publico, ultimoAdmin, aplicarCampos, mesmoNome, nomeCompleto };
