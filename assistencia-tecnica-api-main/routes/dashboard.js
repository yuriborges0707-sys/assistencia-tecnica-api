const express = require('express');
const OrdemServico = require('../models/OrdemServico');
const Peca = require('../models/Peca');
const { validar } = require('../middleware/validar');
const { periodo } = require('../validators/ordem');
const { inicioDoDia, fimDoDia, hojeISO, inicioDoMesISO } = require('../utils/datas');
const { STATUS, EM_ANDAMENTO } = require('../utils/constantes');
const rota = require('../utils/rota');

const router = express.Router();

const recebimentos = (de, ate) => OrdemServico.aggregate([
  { $match: { 'pagamentos.data': { $gte: de, $lte: ate } } },
  { $unwind: '$pagamentos' },
  { $match: { 'pagamentos.data': { $gte: de, $lte: ate } } },
  { $group: { _id: '$pagamentos.forma', total: { $sum: '$pagamentos.valor' }, quantidade: { $sum: 1 } } },
  { $sort: { total: -1 } },
  { $project: { _id: 0, forma: '$_id', total: { $round: ['$total', 2] }, quantidade: 1 } }
]);

const aReceber = () => OrdemServico.aggregate([
  { $match: { status: { $ne: 'CANCELADA' } } },
  { $project: { saldo: { $subtract: [{ $ifNull: ['$valor', 0] }, { $sum: '$pagamentos.valor' }] } } },
  { $match: { saldo: { $gt: 0 } } },
  { $group: { _id: null, total: { $sum: '$saldo' }, ordens: { $sum: 1 } } }
]);

const producaoPorTecnico = (de, ate) => OrdemServico.aggregate([
  { $match: { tecnico: { $ne: null }, dataConclusao: { $gte: de, $lte: ate } } },
  { $group: { _id: '$tecnico', concluidas: { $sum: 1 }, valor: { $sum: { $ifNull: ['$valor', 0] } } } },
  { $lookup: { from: 'tecnicos', localField: '_id', foreignField: '_id', as: 'tecnico' } },
  { $unwind: '$tecnico' },
  { $sort: { concluidas: -1, valor: -1 } },
  { $limit: 10 },
  { $project: { _id: 1, nome: '$tecnico.nome', concluidas: 1, valor: { $round: ['$valor', 2] } } }
]);

router.get('/', validar(periodo, 'query'), rota(async (req, res) => {
  const textoDe = req.filtros.de ?? inicioDoMesISO();
  const textoAte = req.filtros.ate ?? hojeISO();
  const de = inicioDoDia(textoDe);
  const ate = fimDoDia(textoAte);
  const hoje = inicioDoDia(hojeISO());

  const filtroAtraso = { status: { $in: EM_ANDAMENTO }, previsaoEntrega: { $lt: hoje } };

  const [grupos, formas, saldo, tecnicos, abertas, concluidas, totalAtrasadas, atrasadas, pecasBaixas] = await Promise.all([
    OrdemServico.aggregate([{ $group: { _id: '$status', total: { $sum: 1 } } }]),
    recebimentos(de, ate),
    aReceber(),
    producaoPorTecnico(de, ate),
    OrdemServico.countDocuments({ createdAt: { $gte: de, $lte: ate } }),
    OrdemServico.countDocuments({ dataConclusao: { $gte: de, $lte: ate } }),
    OrdemServico.countDocuments(filtroAtraso),
    OrdemServico.find(filtroAtraso).sort('previsaoEntrega').limit(10).populate('cliente tecnico'),
    Peca.find({ $expr: { $lte: ['$estoque', '$estoqueMinimo'] } }).sort('estoque').limit(10)
  ]);

  const porStatus = Object.fromEntries(STATUS.map(status => [
    status,
    grupos.find(grupo => grupo._id === status)?.total ?? 0
  ]));
  const recebido = Math.round(formas.reduce((soma, forma) => soma + forma.total, 0) * 100) / 100;
  const pagamentos = formas.reduce((soma, forma) => soma + forma.quantidade, 0);

  res.json({
    periodo: { de: textoDe, ate: textoAte },
    ordens: {
      porStatus,
      emAndamento: EM_ANDAMENTO.reduce((total, status) => total + porStatus[status], 0),
      prontasParaEntrega: porStatus.CONCLUIDA,
      atrasadas: totalAtrasadas,
      abertasNoPeriodo: abertas,
      concluidasNoPeriodo: concluidas
    },
    financeiro: {
      recebido,
      pagamentos,
      ticketMedio: pagamentos ? Math.round((recebido / pagamentos) * 100) / 100 : 0,
      aReceber: Math.round((saldo[0]?.total ?? 0) * 100) / 100,
      ordensComSaldo: saldo[0]?.ordens ?? 0,
      porForma: formas
    },
    tecnicos,
    atrasadas,
    pecasBaixas
  });
}));

module.exports = router;
