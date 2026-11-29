const express = require('express');
const Peca = require('../models/Peca');
const MovimentoEstoque = require('../models/MovimentoEstoque');
const OrdemServico = require('../models/OrdemServico');
const crud = require('./crud');
const { permitir } = require('../middleware/auth');
const { validar, validarId } = require('../middleware/validar');
const esquemas = require('../validators/cadastros');
const { registrar, movimentarManual } = require('../services/estoque');
const { naoEncontrado } = require('../utils/erros');
const { filtroBusca } = require('../utils/listagem');
const rota = require('../utils/rota');

const router = express.Router();
const gerenciar = permitir('admin', 'atendente');
router.param('id', validarId);

function filtroPeca({ busca, baixo }) {
  const filtro = filtroBusca(busca, ['nome', 'codigo', 'categoria', 'fornecedor']);
  if (baixo) filtro.$expr = { $lte: ['$estoque', '$estoqueMinimo'] };
  return filtro;
}

router.get('/:id/movimentos', gerenciar, rota(async (req, res) => {
  if (!(await Peca.exists({ _id: req.params.id }))) throw naoEncontrado();
  res.json(await MovimentoEstoque.find({ peca: req.params.id }).sort('-createdAt').limit(50).populate('ordem', 'ordem'));
}));

router.patch('/:id/estoque', gerenciar, validar(esquemas.movimento), rota(async (req, res) => {
  res.json(await movimentarManual(req.params.id, req.dados, req.usuario));
}));

router.use(crud({
  Model: Peca,
  esquemas: { lista: esquemas.listaPecas, criar: esquemas.peca, atualizar: esquemas.atualizarPeca },
  filtro: filtroPeca,
  escrever: [gerenciar],
  remover: [permitir('admin')],
  async depoisDeCriar(peca, usuario) {
    if (peca.estoque > 0) await registrar(peca, 'ENTRADA', peca.estoque, { motivo: 'Estoque inicial', usuario });
  },
  emUso: async id => (await OrdemServico.exists({ 'itens.peca': id })) && 'Esta peça foi usada em ordens de serviço'
}));

module.exports = router;
