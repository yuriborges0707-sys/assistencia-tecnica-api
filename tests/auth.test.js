process.env.JWT_SECRET = 'segredo-de-teste';

const test = require('node:test');
const assert = require('node:assert');
const jwt = require('jsonwebtoken');
const Usuario = require('../models/Usuario');
const { autenticar, apenasAdmin } = require('../middleware/auth');

// Simula o banco: findById(...).select(...) devolve o usuário combinado em cada teste
const usuarioNoBanco = u => { Usuario.findById = () => ({ select: async () => u }); };
const token = (payload = { id: 'u1' }) => jwt.sign(payload, process.env.JWT_SECRET);

// Executa um middleware com pedido/resposta falsos e devolve { status, body, passou }
async function rodar(mw, req) {
  const r = { status: null, body: null, passou: false };
  const res = { status(c) { r.status = c; return this; }, json(b) { r.body = b; return this; } };
  await mw(req, res, () => { r.passou = true; });
  return r;
}
const comToken = t => ({ headers: { authorization: `Bearer ${t}` } });

test('sem token: 401', async () => {
  const r = await rodar(autenticar, { headers: {} });
  assert.strictEqual(r.status, 401);
});

test('token inválido: 401', async () => {
  const r = await rodar(autenticar, comToken('lixo'));
  assert.strictEqual(r.status, 401);
});

test('usuário apagado: 401 mesmo com token válido', async () => {
  usuarioNoBanco(null);
  const r = await rodar(autenticar, comToken(token()));
  assert.strictEqual(r.status, 401);
});

test('atendente passa no login mas leva 403 na rota de admin', async () => {
  usuarioNoBanco({ _id: 'u1', perfil: 'atendente' });
  const req = comToken(token());
  assert.ok((await rodar(autenticar, req)).passou);
  assert.strictEqual((await rodar(apenasAdmin, req)).status, 403);
});

test('admin passa na rota de admin', async () => {
  usuarioNoBanco({ _id: 'u1', perfil: 'admin' });
  const req = comToken(token());
  await rodar(autenticar, req);
  assert.ok((await rodar(apenasAdmin, req)).passou);
});

test('o perfil vale o do banco, não o que estiver escrito no token', async () => {
  usuarioNoBanco({ _id: 'u1', perfil: 'atendente' });
  const req = comToken(token({ id: 'u1', perfil: 'admin' })); // token "mentindo"
  await rodar(autenticar, req);
  assert.strictEqual((await rodar(apenasAdmin, req)).status, 403);
});
