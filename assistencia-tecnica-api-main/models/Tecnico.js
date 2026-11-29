const mongoose = require('mongoose');

module.exports = mongoose.model('Tecnico', new mongoose.Schema({
  nome: { type: String, required: true, trim: true, maxlength: 120 },
  especialidade: { type: String, trim: true, maxlength: 80 },
  telefone: { type: String, trim: true },
  ativo: { type: Boolean, default: true }
}, { timestamps: true }));
