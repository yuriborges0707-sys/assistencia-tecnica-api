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
  return null;
}

module.exports = { PERFIS, publico, ultimoAdmin, aplicarCampos };
