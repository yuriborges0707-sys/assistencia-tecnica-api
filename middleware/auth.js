const jwt = require('jsonwebtoken');
const Usuario = require('../models/Usuario');

// Sem valor padrão: se faltar, o servidor não sobe (evita token falso com segredo conhecido)
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  console.error('Defina a variável de ambiente JWT_SECRET (veja o .env.example)');
  process.exit(1);
}

// Exige o header:  Authorization: Bearer <token>
// O perfil vem do banco, não do token: se o usuário for apagado ou rebaixado, vale na hora.
async function autenticar(req, res, next) {
  const [tipo, token] = (req.headers.authorization || '').split(' ');
  if (tipo !== 'Bearer' || !token) {
    return res.status(401).json({ erro: 'Token não informado' });
  }

  let payload;
  try {
    payload = jwt.verify(token, JWT_SECRET);
  } catch {
    return res.status(401).json({ erro: 'Token inválido ou expirado' });
  }

  try {
    const usuario = await Usuario.findById(payload.id).select('perfil');
    if (!usuario) return res.status(401).json({ erro: 'Usuário não existe mais' });
    req.usuario = { id: usuario._id, perfil: usuario.perfil };
    next();
  } catch (e) { next(e); }
}

// Libera a rota apenas para usuários com perfil "admin"
function apenasAdmin(req, res, next) {
  if (req.usuario.perfil !== 'admin') {
    return res.status(403).json({ erro: 'Acesso permitido apenas para administradores' });
  }
  next();
}

module.exports = { autenticar, apenasAdmin, JWT_SECRET };
