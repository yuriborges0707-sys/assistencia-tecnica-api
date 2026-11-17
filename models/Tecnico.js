const mongoose = require('mongoose');

module.exports = mongoose.model('Tecnico', new mongoose.Schema({
  nome: { type: String, required: true, trim: true },
  especialidade: String,
  telefone: String,
  ativo: { type: Boolean, default: true }
}, { timestamps: true }));
