const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const Usuario = require('../models/Usuario');

const [nome, email, senha, dbName] = process.argv.slice(2);

async function main() {
  if (!nome || !email || !senha || senha.length < 6) {
    console.error('Uso: node --env-file=.env scripts/criar-admin.js "Nome" email senha(6+ caracteres) [nomeDoBanco]');
    process.exit(1);
  }
  if (!process.env.MONGO_URI) {
    console.error('Defina MONGO_URI no arquivo .env');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI, dbName ? { dbName } : {});

  const emailLimpo = email.trim().toLowerCase();
  await Usuario.findOneAndUpdate(
    { email: emailLimpo },
    { nome, email: emailLimpo, senha: await bcrypt.hash(senha, 10), perfil: 'admin', ativo: true },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  );

  console.log(`Admin pronto: ${emailLimpo} (banco: ${mongoose.connection.name})`);
  await mongoose.disconnect();
}

main().catch(e => { console.error('Erro:', e.message); process.exit(1); });
