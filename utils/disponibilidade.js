const OrdemServico = require('../models/OrdemServico');

// Status que contam como "em andamento" (o técnico está ocupado).
// Para mudar a regra, é só editar esta lista.
const EM_ANDAMENTO = ['ABERTA', 'EM_ANALISE', 'AGUARDANDO_PECA', 'EM_REPARO'];

// Usado ao criar (POST) ou atualizar (PUT) uma ordem:
// se o técnico informado já está em outra ordem em andamento, recusa com 409.
async function bloquearTecnicoOcupado(req, res, next) {
  try {
    const { tecnico, status } = req.body;
    if (typeof tecnico !== 'string') return next();             // sem técnico (ou formato estranho: a validação cuida)
    if (!EM_ANDAMENTO.includes(status || 'ABERTA')) return next(); // ordem já concluída/cancelada não ocupa ninguém

    const filtro = { tecnico, status: { $in: EM_ANDAMENTO } };
    if (req.params.id) filtro._id = { $ne: req.params.id };      // ao atualizar, ignora a própria ordem

    if (await OrdemServico.exists(filtro)) {
      return res.status(409).json({ erro: 'Técnico indisponível: já está em uma ordem de serviço em andamento' });
    }
    next();
  } catch (e) { next(e); }
}

module.exports = { EM_ANDAMENTO, bloquearTecnicoOcupado };