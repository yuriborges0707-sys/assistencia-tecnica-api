const express = require('express');
const OrdemServico = require('../models/OrdemServico');
const crud = require('./crud');
const { SEM_PERMISSAO } = require('../middleware/auth');
const { bloquearTecnicoOcupado } = require('../utils/disponibilidade');

const router = express.Router();

// GET /ordem/v1/ordem/:ordem  -> busca pela ordem 1, ordem 2... (ex.: /ordem/v1/ordem/3)
router.get('/ordem/:ordem', async (req, res, next) => {
  try {
    const numero = Number(req.params.ordem);
    if (!Number.isInteger(numero)) return res.status(400).json({ erro: 'Número da ordem inválido' });

    const ordem = await OrdemServico.findOne({ ordem: numero }).populate('cliente tecnico');
    if (!ordem) return res.status(404).json({ erro: 'Registro não encontrado' });
    res.json(ordem);
  } catch (e) { next(e); }
});

// Ao criar ou trocar o técnico: recusa se ele já estiver em outra ordem em andamento
router.post('/', bloquearTecnicoOcupado);
router.put('/:id', bloquearTecnicoOcupado);

// PATCH /ordem/v1/:id/concluir  -> marca a ordem como CONCLUIDA
router.patch('/:id/concluir', async (req, res, next) => {
  try {
    const ordem = await OrdemServico.findById(req.params.id);
    if (!ordem) return res.status(404).json({ erro: 'Registro não encontrado' });

    // Perfil "tecnico" só conclui as ordens que estão atribuídas a ele
    if (req.usuario.perfil === 'tecnico') {
      const ehDele = req.usuario.tecnico && String(ordem.tecnico) === String(req.usuario.tecnico);
      if (!ehDele) return res.status(403).json({ erro: SEM_PERMISSAO });
    }

    if (['CONCLUIDA', 'ENTREGUE'].includes(ordem.status)) {
      return res.status(409).json({ erro: 'Esta ordem já foi concluída' });
    }
    if (ordem.status === 'CANCELADA') {
      return res.status(409).json({ erro: 'Ordem cancelada não pode ser concluída' });
    }

    ordem.status = 'CONCLUIDA';
    ordem.dataConclusao = new Date();
    await ordem.save();
    res.json(ordem);
  } catch (e) { next(e); }
});

// O restante (criar, listar, buscar por ID, atualizar, excluir) vem do CRUD genérico
router.use(crud(OrdemServico, 'cliente tecnico'));

module.exports = router;