const mongoose = require('mongoose');

module.exports = mongoose.model('Cliente', new mongoose.Schema({
  nome: { type: String, required: true, trim: true },
  telefone: { type: String, required: true },
  email: { type: String, trim: true, lowercase: true },
  endereco: String
}, { timestamps: true }));
