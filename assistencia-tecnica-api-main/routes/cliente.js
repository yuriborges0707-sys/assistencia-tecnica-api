const express = require('express');
const Cliente = require('../models/Cliente');
const OrdemServico = require('../models/OrdemServico');
const crud = require('./crud');
const { validarId } = require('../middleware/validar');
const esquemas = require('../validators/cadastros');
const { naoEncontrado } = require('../utils/erros');
const { escaparRegex } = require('../utils/listagem');
const { soDigitos } = require('../utils/documento');
const rota = require('../utils/rota');
const { EM_ANDAMENTO } = require('../utils/constantes');

const router = express.Router();
router.param('id', validarId);

function filtroCliente({ busca }) {
  if (!busca) return {};
  const regex = new RegExp(escaparRegex(busca), 'i');
  const condicoes = [{ nome: regex }, { email: regex }, { telefone: regex }];
  const digitos = soDigitos(busca);
  if (digitos.length >= 3) condicoes.push({ documento: new RegExp(digitos) });
  return { $or: condicoes };
}

router.get('/:id/ordens', rota(async (req, res) => {
  if (!(await Cliente.exists({ _id: req.params.id }))) throw naoEncontrado();
  res.json(await OrdemServico.find({ cliente: req.params.id }).sort('-ordem').limit(100).populate('tecnico'));
}));

router.use(crud({
  Model: Cliente,
  esquemas: { lista: esquemas.listaClientes, criar: esquemas.cliente, atualizar: esquemas.atualizarCliente },
  filtro: filtroCliente,
emUso: async id => (await OrdemServico.exists({
  cliente: id,
  status: { $in: EM_ANDAMENTO }
})) && 'Este cliente possui ordens de serviço em andamento'
 })); 

module.exports = router;
