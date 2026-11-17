const mongoose = require('mongoose');

module.exports = mongoose.model('Usuario', new mongoose.Schema({
  nome: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, trim: true, lowercase: true },
  senha: { type: String, required: true, minlength: 6, select: false }, // guardada como hash
  perfil: { type: String, enum: ['admin', 'atendente'], default: 'atendente' }
}, { timestamps: true }));
