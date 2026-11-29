const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { rateLimit } = require('express-rate-limit');
const Usuario = require('../models/Usuario');
const { autenticar, JWT_SECRET } = require('../middleware/auth');
const { validar } = require('../middleware/validar');
const { registro, login } = require('../validators/usuario');
const { ErroApi } = require('../utils/erros');
const { publico } = require('../utils/usuario');
const rota = require('../utils/rota');

const router = express.Router();

const limitarTentativas = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { erro: 'Muitas tentativas. Aguarde alguns minutos e tente de novo.' }
});

router.post('/registrar', limitarTentativas, validar(registro), rota(async (req, res) => {
  const { nome, email, senha } = req.dados;
  const usuario = await Usuario.create({ nome, email, senha: await bcrypt.hash(senha, 10) });
  res.status(201).json({ id: usuario._id, nome: usuario.nome, email: usuario.email, perfil: usuario.perfil });
}));

router.post('/login', limitarTentativas, validar(login), rota(async (req, res) => {
  const { email, senha } = req.dados;
  const usuario = await Usuario.findOne({ email }).select('+senha');
  const senhaCorreta = usuario && await bcrypt.compare(senha, usuario.senha);

  if (!senhaCorreta) throw new ErroApi(401, 'E-mail ou senha inválidos');
  if (usuario.ativo === false) throw new ErroApi(403, 'Conta desativada. Procure um administrador.');

  const token = jwt.sign({ id: usuario._id }, JWT_SECRET, { expiresIn: '24h' });
  res.json({ token, usuario: { id: usuario._id, nome: usuario.nome, perfil: usuario.perfil } });
}));

// Única rota de /auth que exige login: devolve quem é o dono do token
router.get('/me', autenticar, rota(async (req, res) => {
  const usuario = await Usuario.findById(req.usuario.id).populate('tecnico', 'nome especialidade');
  res.json(publico(usuario));
}));

module.exports = router;
