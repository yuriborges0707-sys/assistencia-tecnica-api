const bcrypt = require('bcryptjs');
const Usuario = require('../models/Usuario');

const publico = usuario => ({
  _id: usuario._id,
  nome: usuario.nome,
  email: usuario.email,
  perfil: usuario.perfil,
  tecnico: usuario.tecnico ?? null,
  ativo: usuario.ativo !== false,
  createdAt: usuario.createdAt,
  updatedAt: usuario.updatedAt
});

async function ultimoAdmin(usuario) {
  if (usuario.perfil !== 'admin') return false;
  const admins = await Usuario.countDocuments({ perfil: 'admin', ativo: { $ne: false } });
  return admins <= 1;
}

async function aplicarCampos(usuario, { nome, email, senha }) {
  if (nome !== undefined) usuario.nome = nome;
  if (email !== undefined) usuario.email = email;
  if (senha !== undefined) usuario.senha = await bcrypt.hash(senha, 10);
}

module.exports = { publico, ultimoAdmin, aplicarCampos };
