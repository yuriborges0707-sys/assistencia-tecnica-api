const mongoose = require('mongoose');
const { PERFIS } = require('../utils/constantes');

module.exports = mongoose.model('Usuario', new mongoose.Schema({
  nome: { type: String, required: true, trim: true, maxlength: 120 },
  email: { type: String, required: true, unique: true, trim: true, lowercase: true, maxlength: 160 },
  senha: { type: String, required: true, minlength: 6, select: false },
  perfil: { type: String, enum: PERFIS, default: 'atendente' },
  tecnico: { type: mongoose.Schema.Types.ObjectId, ref: 'Tecnico', default: null },
  ativo: { type: Boolean, default: true }
}, { timestamps: true }));
