const test = require('node:test');
const assert = require('node:assert');
const bcrypt = require('bcryptjs');
const Usuario = require('../models/Usuario');
const { ultimoAdmin, aplicarCampos } = require('../utils/usuario');

const admins = n => { Usuario.countDocuments = async () => n; };

test('único admin é detectado (não pode ser apagado nem rebaixado)', async () => {
  admins(1);
  assert.strictEqual(await ultimoAdmin({ perfil: 'admin' }), true);
});

test('havendo outro admin, pode apagar/rebaixar', async () => {
  admins(2);
  assert.strictEqual(await ultimoAdmin({ perfil: 'admin' }), false);
});

test('atendente nunca é "último admin"', async () => {
  admins(1);
  assert.strictEqual(await ultimoAdmin({ perfil: 'atendente' }), false);
});

test('campos com tipo errado dão erro de validação', async () => {
  assert.ok(await aplicarCampos({}, { nome: 123 }));
  assert.ok(await aplicarCampos({}, { email: { $gt: '' } }));
  assert.ok(await aplicarCampos({}, { senha: '123' }));
});

test('senha nova é salva com hash, e campos não enviados não mudam', async () => {
  const u = { nome: 'Ana', email: 'ana@email.com' };
  assert.strictEqual(await aplicarCampos(u, { senha: 'segredo123' }), null);
  assert.notStrictEqual(u.senha, 'segredo123');
  assert.ok(await bcrypt.compare('segredo123', u.senha));
  assert.strictEqual(u.nome, 'Ana');
});
