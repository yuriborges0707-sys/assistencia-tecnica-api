const express = require('express');
const { validar, validarId } = require('../middleware/validar');
const rota = require('../utils/rota');
const { ErroApi, naoEncontrado } = require('../utils/erros');
const { listar, responderLista } = require('../utils/listagem');

module.exports = function crud({
  Model,
  esquemas,
  filtro = () => ({}),
  ordem = 'nome',
  escrever = [],
  remover = [],
  antesDeAtualizar,
  depoisDeCriar,
  emUso
}) {
  const router = express.Router();
  router.param('id', validarId);

  router.get('/', validar(esquemas.lista, 'query'), rota(async (req, res) => {
    responderLista(res, await listar(Model, filtro(req.filtros), req.filtros, { ordem }));
  }));

  router.get('/:id', rota(async (req, res) => {
    const registro = await Model.findById(req.params.id);
    if (!registro) throw naoEncontrado();
    res.json(registro);
  }));

  router.post('/', ...escrever, validar(esquemas.criar), rota(async (req, res) => {
    const registro = await Model.create(req.dados);
    if (depoisDeCriar) await depoisDeCriar(registro, req.usuario);
    res.status(201).json(registro);
  }));

  router.put('/:id', ...escrever, validar(esquemas.atualizar), rota(async (req, res) => {
    const registro = await Model.findById(req.params.id);
    if (!registro) throw naoEncontrado();
    if (antesDeAtualizar) await antesDeAtualizar(registro, req.dados);
    registro.set(req.dados);
    await registro.save();
    res.json(registro);
  }));

  router.delete('/:id', ...remover, rota(async (req, res) => {
    const registro = await Model.findById(req.params.id);
    if (!registro) throw naoEncontrado();
    const motivo = emUso && await emUso(req.params.id);
    if (motivo) throw new ErroApi(409, motivo);
    await registro.deleteOne();
    res.json({ mensagem: 'Registro removido com sucesso' });
  }));

  return router;
};
