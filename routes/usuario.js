const express = require('express');
const Usuario = require('../models/Usuario');
const { PERFIS, publico, ultimoAdmin, aplicarCampos } = require('../utils/usuario');

const router = express.Router();
const naoEncontrado = res => res.status(404).json({ erro: 'Registro não encontrado' });

// R - READ (lista)
router.get('/', async (req, res, next) => {
  try { res.json((await Usuario.find().limit(100)).map(publico)); }
  catch (e) { next(e); }
});


// U - UPDATE (nome, e-mail, senha e perfil)
router.put('/:id', async (req, res, next) => {
  try {
    const usuario = await Usuario.findById(req.params.id);
    if (!usuario) return naoEncontrado(res);

    const { perfil } = req.body;
    if (perfil !== undefined) {
      if (!PERFIS.includes(perfil)) return res.status(400).json({ erro: 'Perfil inválido' });
      if (perfil !== usuario.perfil && await ultimoAdmin(usuario)) {
        return res.status(409).json({ erro: 'Não é possível rebaixar o único administrador' });
      }
      usuario.perfil = perfil;
    }

    const erro = await aplicarCampos(usuario, req.body);
    if (erro) return res.status(400).json({ erro });

    await usuario.save();
    res.json(publico(usuario));
  } catch (e) { next(e); }
});

// D - DELETE
router.delete('/:id', async (req, res, next) => {
  try {
    const usuario = await Usuario.findById(req.params.id);
    if (!usuario) return naoEncontrado(res);
    if (await ultimoAdmin(usuario)) {
      return res.status(409).json({ erro: 'Não é possível apagar o único administrador' });
    }
    await usuario.deleteOne();
    res.json({ mensagem: 'Registro removido com sucesso' });
  } catch (e) { next(e); }
});

module.exports = router;
