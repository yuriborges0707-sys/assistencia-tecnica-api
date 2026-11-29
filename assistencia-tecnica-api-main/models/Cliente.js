const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  nome: { type: String, required: true, trim: true, maxlength: 120 },
  telefone: { type: String, required: true, trim: true },
  email: { type: String, trim: true, lowercase: true, maxlength: 160 },
  documento: { type: String, trim: true },
  endereco: { type: String, trim: true, maxlength: 200 },
  observacoes: { type: String, trim: true, maxlength: 500 }
}, { timestamps: true });

schema.index(
  { documento: 1 },
  { unique: true, partialFilterExpression: { documento: { $type: 'string', $gt: '' } } }
);

module.exports = mongoose.model('Cliente', schema);
