const express = require('express');
const bcrypt = require('bcryptjs');
const Usuario = require('../models/Usuario');
const { validar } = require('../middleware/validar');
const { conta } = require('../validators/usuario');
const { publico, ultimoAdmin, aplicarCampos } = require('../utils/usuario');
const { ErroApi } = require('../utils/erros');
const rota = require('../utils/rota');

const router = express.Router();

router.get('/', rota(async (req, res) => {
  res.json(publico(await Usuario.findById(req.usuario.id)));
}));

router.put('/', validar(conta), rota(async (req, res) => {
  const usuario = await Usuario.findById(req.usuario.id).select('+senha');

  if (req.dados.senha !== undefined) {
    const { senhaAtual } = req.dados;
    const correta = senhaAtual && await bcrypt.compare(senhaAtual, usuario.senha);
    if (!correta) throw new ErroApi(401, 'Senha atual incorreta', { senhaAtual: 'Senha atual incorreta' });
  }

  await aplicarCampos(usuario, req.dados);
  await usuario.save();
  res.json(publico(usuario));
}));

router.delete('/', rota(async (req, res) => {
  const usuario = await Usuario.findById(req.usuario.id);
  if (await ultimoAdmin(usuario)) {
    throw new ErroApi(409, 'Você é o único administrador: promova outro usuário antes de apagar seu login');
  }
  await usuario.deleteOne();
  res.json({ mensagem: 'Login removido com sucesso' });
}));

module.exports = router;
