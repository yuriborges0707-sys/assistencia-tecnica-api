const mongoose = require('mongoose');
const Cliente = require('./Cliente');
const Tecnico = require('./Tecnico');
const Contador = require('./contador');
const { STATUS, EM_ANDAMENTO, PRIORIDADES, FORMAS_PAGAMENTO } = require('../utils/constantes');

const { ObjectId } = mongoose.Schema.Types;
const centavos = valor => Math.round(valor * 100) / 100;
const DIA = 24 * 60 * 60 * 1000;

const itemSchema = new mongoose.Schema({
  peca: { type: ObjectId, ref: 'Peca' },
  descricao: { type: String, required: true, trim: true, maxlength: 160 },
  quantidade: { type: Number, required: true, min: 1 },
  valorUnitario: { type: Number, required: true, min: 0 }
});

const pagamentoSchema = new mongoose.Schema({
  valor: { type: Number, required: true, min: 0.01 },
  forma: { type: String, enum: FORMAS_PAGAMENTO, required: true },
  data: { type: Date, default: Date.now },
  observacao: { type: String, trim: true, maxlength: 200 },
  usuario: { type: ObjectId, ref: 'Usuario' },
  usuarioNome: String
});

const historicoSchema = new mongoose.Schema({
  de: { type: String, enum: STATUS },
  para: { type: String, enum: STATUS, required: true },
  observacao: { type: String, trim: true, maxlength: 500 },
  usuario: { type: ObjectId, ref: 'Usuario' },
  usuarioNome: String,
  data: { type: Date, default: Date.now }
}, { _id: false });

const schema = new mongoose.Schema({
  ordem: { type: Number, unique: true, sparse: true, immutable: true },
  cliente: {
    type: ObjectId, ref: 'Cliente', required: true,
    validate: { validator: async id => !!(await Cliente.exists({ _id: id })), message: 'Cliente não encontrado' }
  },
  tecnico: {
    type: ObjectId, ref: 'Tecnico',
    validate: { validator: async id => !id || !!(await Tecnico.exists({ _id: id })), message: 'Técnico não encontrado' }
  },
  equipamento: { type: String, required: true, trim: true, maxlength: 120 },
  marca: { type: String, trim: true, maxlength: 60 },
  modelo: { type: String, trim: true, maxlength: 80 },
  numeroSerie: { type: String, trim: true, maxlength: 60 },
  acessorios: { type: String, trim: true, maxlength: 200 },
  condicao: { type: String, trim: true, maxlength: 300 },
  defeito: { type: String, required: true, trim: true, maxlength: 200 },
  motivo: { type: String, trim: true, maxlength: 1000 },
  diagnostico: { type: String, trim: true, maxlength: 1000 },
  solucao: { type: String, trim: true, maxlength: 1000 },
  observacoes: { type: String, trim: true, maxlength: 1000 },
  status: { type: String, enum: STATUS, default: 'ABERTA', index: true },
  prioridade: { type: String, enum: PRIORIDADES, default: 'NORMAL' },
  previsaoEntrega: Date,
  garantiaDias: { type: Number, min: 0, max: 730, default: 90 },
  itens: { type: [itemSchema], default: [] },
  maoDeObra: { type: Number, min: 0 },
  desconto: { type: Number, min: 0, default: 0 },
  valor: { type: Number, min: 0 },
  pagamentos: { type: [pagamentoSchema], default: [] },
  historico: { type: [historicoSchema], default: [] },
  dataConclusao: Date,
  dataEntrega: Date,
  dataCancelamento: Date
}, {
  timestamps: true,
  id: false,
  optimisticConcurrency: true,
  toJSON: {
    virtuals: true,
    versionKey: false,
    transform: (_doc, json) => {
      json.maoDeObra = json.maoDeObra ?? json.valor ?? 0;
      json.valor = json.valor ?? 0;
      return json;
    }
  }
});

schema.index({ cliente: 1, createdAt: -1 });
schema.index({ tecnico: 1, status: 1 });

schema.virtual('totalItens').get(function () {
  return centavos((this.itens ?? []).reduce((soma, item) => soma + item.quantidade * item.valorUnitario, 0));
});

schema.virtual('valorPago').get(function () {
  return centavos((this.pagamentos ?? []).reduce((soma, pagamento) => soma + pagamento.valor, 0));
});

schema.virtual('saldo').get(function () {
  return Math.max(0, centavos((this.valor ?? 0) - this.valorPago));
});

schema.virtual('situacaoPagamento').get(function () {
  if (!this.valor) return 'SEM_VALOR';
  if (this.saldo === 0) return 'PAGO';
  return this.valorPago > 0 ? 'PARCIAL' : 'PENDENTE';
});

schema.virtual('atrasada').get(function () {
  return !!this.previsaoEntrega && EM_ANDAMENTO.includes(this.status) && this.previsaoEntrega.getTime() + DIA / 2 < Date.now();
});

schema.virtual('garantiaAte').get(function () {
  if (!this.dataEntrega || !this.garantiaDias) return null;
  return new Date(this.dataEntrega.getTime() + this.garantiaDias * DIA);
});

schema.pre('validate', function () {
  if (this.maoDeObra === undefined || this.maoDeObra === null) this.maoDeObra = this.valor ?? 0;
  const subtotal = centavos(this.maoDeObra + this.totalItens);
  const desconto = this.desconto ?? 0;
  if (desconto > subtotal) {
    this.invalidate('desconto', 'O desconto não pode ser maior que o total');
    return;
  }
  this.valor = centavos(subtotal - desconto);
});

schema.pre('save', async function () {
  if (!this.isNew) return;
  const contador = await Contador.findOneAndUpdate(
    { _id: 'ordem' }, { $inc: { seq: 1 } }, { new: true, upsert: true }
  );
  this.ordem = contador.seq;
});

module.exports = mongoose.model('OrdemServico', schema);
