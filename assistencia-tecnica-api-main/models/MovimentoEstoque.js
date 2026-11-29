const mongoose = require('mongoose');
const { TIPOS_MOVIMENTO } = require('../utils/constantes');

const { ObjectId } = mongoose.Schema.Types;

module.exports = mongoose.model('MovimentoEstoque', new mongoose.Schema({
  peca: { type: ObjectId, ref: 'Peca', required: true, index: true },
  tipo: { type: String, enum: TIPOS_MOVIMENTO, required: true },
  quantidade: { type: Number, required: true },
  saldo: { type: Number, required: true },
  motivo: { type: String, trim: true, maxlength: 200 },
  ordem: { type: ObjectId, ref: 'OrdemServico' },
  usuario: { type: ObjectId, ref: 'Usuario' },
  usuarioNome: String
}, { timestamps: { createdAt: true, updatedAt: false } }));
