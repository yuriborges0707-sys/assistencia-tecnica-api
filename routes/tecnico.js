const express = require('express');
const Tecnico = require('../models/Tecnico');
const OrdemServico = require('../models/OrdemServico');
const crud = require('./crud');
const { EM_ANDAMENTO } = require('../utils/disponibilidade');

const router = express.Router();


// IDs (em texto) dos técnicos que têm pelo menos uma ordem em andamento
async function idsOcupados() {
  const ids = await OrdemServico.distinct('tecnico', {
    status: { $in: EM_ANDAMENTO },
    tecnico: { $ne: null }
  });
  return new Set(ids.map(String));
}

// Devolve o técnico com os campos extras "disponivel" e "disponibilidade"
const comDisponibilidade = (tecnico, ocupados) => {
  const disponivel = !ocupados.has(String(tecnico._id));
  return { ...tecnico.toObject(), disponivel, disponibilidade: disponivel ? 'disponível' : 'indisponível' };
};

// Lista. Filtros: ?disponivel=true (só livres) ou ?disponivel=false (só ocupados)
router.get('/', async (req, res, next) => {
  try {
    const { disponivel, ...resto } = req.query;
    const filtro = Object.fromEntries(
      Object.entries(resto).filter(([campo]) => campo in Tecnico.schema.paths)
    );
    const ocupados = await idsOcupados();
    if (disponivel === 'true') filtro._id = { $nin: [...ocupados] };
    if (disponivel === 'false') filtro._id = { $in: [...ocupados] };

    const tecnicos = await Tecnico.find(filtro).limit(100);
    res.json(tecnicos.map(t => comDisponibilidade(t, ocupados)));
  } catch (e) { next(e); }
});

// Um técnico pelo ID
router.get('/:id', async (req, res, next) => {
  try {
    const tecnico = await Tecnico.findById(req.params.id);
    if (!tecnico) return res.status(404).json({ erro: 'Registro não encontrado' });
    res.json(comDisponibilidade(tecnico, await idsOcupados()));
  } catch (e) { next(e); }
});

// POST, PUT e DELETE continuam vindo do CRUD genérico
router.use(crud(Tecnico, '', id => OrdemServico.exists({ tecnico: id })));

module.exports = router;