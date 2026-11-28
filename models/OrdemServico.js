const mongoose = require('mongoose');
const Cliente = require('./Cliente');
const Tecnico = require('./Tecnico');
const Contador = require('./contador');

const schema = new mongoose.Schema({
  ordem: { type: Number, unique: true, sparse: true, immutable: true }, // ordem 1, ordem 2, ... (gerado sozinho)
  cliente: {
    type: mongoose.Schema.Types.ObjectId, ref: 'Cliente', required: true,
    validate: { validator: async id => !!(await Cliente.exists({ _id: id })), message: 'Cliente não encontrado' }
  },
  tecnico: {
    type: mongoose.Schema.Types.ObjectId, ref: 'Tecnico',
    validate: { validator: async id => !!(await Tecnico.exists({ _id: id })), message: 'Técnico não encontrado' }
  },
  equipamento: { type: String, required: true },
  defeito: { type: String, required: true },   // problema em poucas palavras
  motivo: { type: String, trim: true, maxlength: 1000 }, // explicação do problema ou do motivo da ordem
  status: {
    type: String,
    enum: ['ABERTA', 'EM_ANALISE', 'AGUARDANDO_PECA', 'EM_REPARO', 'CONCLUIDA', 'ENTREGUE', 'CANCELADA'],
    default: 'ABERTA'
  },
  valor: { type: Number, min: 0 },
  observacoes: String,
  dataConclusao: Date
}, { timestamps: true });

// Ao gravar uma ordem NOVA (e só depois de passar nas validações), dá a ela o próximo número.
// O contador é atualizado de uma vez só no banco, então dois pedidos juntos nunca recebem o mesmo número.
schema.pre('save', async function () {
  if (!this.isNew) return;
  const contador = await Contador.findOneAndUpdate(
    { _id: 'ordem' }, { $inc: { seq: 1 } }, { new: true, upsert: true }
  );
  this.ordem = contador.seq;
});

module.exports = mongoose.model('OrdemServico', schema);