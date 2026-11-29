const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  codigo: { type: String, trim: true, uppercase: true, maxlength: 40 },
  nome: { type: String, required: true, trim: true, maxlength: 120 },
  categoria: { type: String, trim: true, maxlength: 60 },
  fornecedor: { type: String, trim: true, maxlength: 120 },
  custo: { type: Number, min: 0, default: 0 },
  preco: { type: Number, required: true, min: 0 },
  estoque: { type: Number, min: 0, default: 0 },
  estoqueMinimo: { type: Number, min: 0, default: 0 }
}, { timestamps: true });

schema.index(
  { codigo: 1 },
  { unique: true, partialFilterExpression: { codigo: { $type: 'string', $gt: '' } } }
);

module.exports = mongoose.model('Peca', schema);
