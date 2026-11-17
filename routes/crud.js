const express = require('express');

// Gera as rotas CRUD de qualquer model.
// antesDeApagar(id): função opcional; se devolver algo verdadeiro, a exclusão é bloqueada (409).
module.exports = function crud(Model, populate = '', antesDeApagar) {
  const router = express.Router();

  // C - CREATE
  router.post('/', async (req, res, next) => {
    try { res.status(201).json(await Model.create(req.body)); }
    catch (e) { next(e); }
  });

  // R - READ (lista, com filtros por query: ?status=ABERTA)
  // Só campos que existem no model entram no filtro (ignora ?$where=... e similares).
  router.get('/', async (req, res, next) => {
    try {
      const filtro = Object.fromEntries(
        Object.entries(req.query).filter(([campo]) => campo in Model.schema.paths)
      );
      res.json(await Model.find(filtro).limit(100).populate(populate));
    } catch (e) { next(e); }
  });

  // R - READ (um registro)
  router.get('/:id', async (req, res, next) => {
    try {
      const doc = await Model.findById(req.params.id).populate(populate);
      if (!doc) return res.status(404).json({ erro: 'Registro não encontrado' });
      res.json(doc);
    } catch (e) { next(e); }
  });

  // U - UPDATE
  router.put('/:id', async (req, res, next) => {
    try {
      const doc = await Model.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
      if (!doc) return res.status(404).json({ erro: 'Registro não encontrado' });
      res.json(doc);
    } catch (e) { next(e); }
  });

  // D - DELETE
  router.delete('/:id', async (req, res, next) => {
    try {
      if (antesDeApagar && await antesDeApagar(req.params.id)) {
        return res.status(409).json({ erro: 'Registro em uso: existem ordens de serviço ligadas a ele' });
      }
      const doc = await Model.findByIdAndDelete(req.params.id);
      if (!doc) return res.status(404).json({ erro: 'Registro não encontrado' });
      res.json({ mensagem: 'Registro removido com sucesso' });
    } catch (e) { next(e); }
  });

  return router;
};
