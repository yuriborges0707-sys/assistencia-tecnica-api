const express = require('express');
const bcrypt = require('bcryptjs');
const Usuario = require('../models/Usuario');
const { publico, ultimoAdmin, aplicarCampos } = require('../utils/usuario');

const router = express.Router();
const semConta = res => res.status(401).json({ erro: 'Usuário não existe mais' });

// R - READ: dados do login de quem está autenticado
router.get('/', async (req, res, next) => {
  try {
    const usuario = await Usuario.findById(req.usuario.id);
    if (!usuario) return semConta(res);
    res.json(publico(usuario));
  } catch (e) { next(e); }
});

// U - UPDATE: nome, e-mail e/ou senha (o perfil não pode ser alterado aqui).
// Para trocar a senha é preciso mandar também "senhaAtual".
router.put('/', async (req, res, next) => {
  try {
    const usuario = await Usuario.findById(req.usuario.id).select('+senha');
    if (!usuario) return semConta(res);

    if (req.body.senha !== undefined) {
      const { senhaAtual } = req.body;
      const ok = typeof senhaAtual === 'string' && await bcrypt.compare(senhaAtual, usuario.senha);
      if (!ok) return res.status(401).json({ erro: 'Senha atual incorreta' });
    }

    const erro = await aplicarCampos(usuario, req.body);
    if (erro) return res.status(400).json({ erro });

    await usuario.save();
    res.json(publico(usuario));
  } catch (e) { next(e); }
});

// D - DELETE: exclui o próprio login (o token deixa de valer na hora)
router.delete('/', async (req, res, next) => {
  try {
    const usuario = await Usuario.findById(req.usuario.id);
    if (!usuario) return semConta(res);
    if (await ultimoAdmin(usuario)) {
      return res.status(409).json({ erro: 'Você é o único administrador: promova outro usuário antes de apagar seu login' });
    }
    await usuario.deleteOne();
    res.json({ mensagem: 'Login removido com sucesso' });
  } catch (e) { next(e); }
});

module.exports = router;
