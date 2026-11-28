const jwt = require('jsonwebtoken');
const Usuario = require('../models/Usuario');

// Sem valor padrão: se faltar, o servidor não sobe (evita token falso com segredo conhecido)
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  console.error('Defina a variável de ambiente JWT_SECRET (veja o .env.example)');
  process.exit(1);
}

// Mensagem única para qualquer ação sem permissão
const SEM_PERMISSAO = 'você não tem permissão para tal ação';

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
    const usuario = await Usuario.findById(payload.id).select('perfil tecnico');
    if (!usuario) return res.status(401).json({ erro: 'Usuário não existe mais' });
    req.usuario = { id: usuario._id, perfil: usuario.perfil, tecnico: usuario.tecnico };
    next();
  } catch (e) { next(e); }
}

// Regra por método HTTP. '*' vale para os métodos que não foram listados.
// Ex.: permitirPorMetodo({ GET: ['admin', 'cliente'], '*': ['admin'] })
function permitirPorMetodo(regra) {
  return (req, res, next) => {
    const perfis = regra[req.method] || regra['*'] || [];
    if (!perfis.includes(req.usuario.perfil)) {
      return res.status(403).json({ erro: SEM_PERMISSAO });
    }
    next();
  };
}

// Mesma regra para todos os métodos. Ex.: permitir('admin', 'atendente')
const permitir = (...perfis) => permitirPorMetodo({ '*': perfis });

// Atalho usado antes: só admin
const apenasAdmin = permitir('admin');

module.exports = { autenticar, permitir, permitirPorMetodo, apenasAdmin, SEM_PERMISSAO, JWT_SECRET };