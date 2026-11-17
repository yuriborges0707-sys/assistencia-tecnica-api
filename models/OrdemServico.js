const mongoose = require('mongoose');
const Cliente = require('./Cliente');
const Tecnico = require('./Tecnico');

module.exports = mongoose.model('OrdemServico', new mongoose.Schema({
  cliente: {
    type: mongoose.Schema.Types.ObjectId, ref: 'Cliente', required: true,
    validate: { validator: async id => !!(await Cliente.exists({ _id: id })), message: 'Cliente não encontrado' }
  },
  tecnico: {
    type: mongoose.Schema.Types.ObjectId, ref: 'Tecnico',
    validate: { validator: async id => !!(await Tecnico.exists({ _id: id })), message: 'Técnico não encontrado' }
  },
  equipamento: { type: String, required: true },
  defeito: { type: String, required: true },
  status: {
    type: String,
    enum: ['ABERTA', 'EM_ANALISE', 'AGUARDANDO_PECA', 'EM_REPARO', 'CONCLUIDA', 'ENTREGUE', 'CANCELADA'],
    default: 'ABERTA'
  },
  valor: { type: Number, min: 0 },
  observacoes: String,
  dataConclusao: Date
}, { timestamps: true }));
