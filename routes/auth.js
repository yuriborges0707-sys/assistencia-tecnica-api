const express = require('express');
const { mesmoNome } = require('../utils/usuario');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Usuario = require('../models/Usuario');
const { JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

// Cadastro de usuário
router.post('/registrar', async (req, res, next) => {
  try {
    const { nome, email, senha } = req.body;
    if (typeof email !== 'string' || typeof senha !== 'string') {
      return res.status(400).json({ erro: 'E-mail e senha devem ser texto' });
    }
    if (senha.length < 6) {
      return res.status(400).json({ erro: 'A senha deve ter pelo menos 6 caracteres' });
    }
    const hash = await bcrypt.hash(senha, 10);
    // o perfil não é aceito do body (evita alguém se cadastrar como admin)
    const usuario = await Usuario.create({ nome, email, senha: hash });
    res.status(201).json({ id: usuario._id, nome: usuario.nome, email: usuario.email, perfil: usuario.perfil });
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ erro: 'E-mail já cadastrado' });
    next(e);
  }
});

// Login -> devolve o token JWT
router.post('/login', async (req, res, next) => {
  try {
    const { email, senha } = req.body;
    if (typeof email !== 'string' || typeof senha !== 'string') {
      return res.status(400).json({ erro: 'E-mail e senha devem ser texto' });
    }
    const usuario = await Usuario.findOne({ email }).select('+senha');
    const ok = usuario && await bcrypt.compare(senha, usuario.senha);
    if (!ok) return res.status(401).json({ erro: 'E-mail ou senha inválidos' });
    
        // Atendente também precisa informar o nome completo cadastrado
    if (usuario.perfil === 'atendente' && !mesmoNome(req.body.nome, usuario.nome)) {
      return res.status(401).json({ erro: 'Atendente deve informar o nome completo cadastrado' });
    }

    const token = jwt.sign({ id: usuario._id }, JWT_SECRET, { expiresIn: '24h' });
    res.json({ token, usuario: { id: usuario._id, nome: usuario.nome, perfil: usuario.perfil } });
  } catch (e) { next(e); }
});

module.exports = router;
