const jwt = require('jsonwebtoken');
const Usuario = require('../models/Usuario');

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET === 'cole_aqui_o_segredo_gerado') {
  throw new Error('Defina um JWT_SECRET próprio no arquivo .env');
}

const SEM_PERMISSAO = 'Você não tem permissão para esta ação';

async function autenticar(req, res, next) {
  const [tipo, token] = (req.headers.authorization || '').split(' ');
  if (tipo !== 'Bearer' || !token) {
    return res.status(401).json({ erro: 'Token não informado' });
  }

  let dados;
  try {
    dados = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    return res.status(401).json({ erro: 'Token inválido ou expirado' });
  }

  try {
    const usuario = await Usuario.findById(dados.id);
    if (!usuario) return res.status(401).json({ erro: 'Usuário não existe mais' });
    if (usuario.ativo === false) return res.status(401).json({ erro: 'Conta desativada' });

    req.usuario = {
      id: String(usuario._id),
      nome: usuario.nome,
      perfil: usuario.perfil,
      tecnico: usuario.tecnico ?? null
    };
    next();
  } catch (e) { next(e); }
}

const permitir = (...perfis) => (req, res, next) => (
  perfis.includes(req.usuario.perfil) ? next() : res.status(403).json({ erro: SEM_PERMISSAO })
);

module.exports = { autenticar, permitir, JWT_SECRET, SEM_PERMISSAO };
