const express = require('express');
const Tecnico = require('../models/Tecnico');
const OrdemServico = require('../models/OrdemServico');
const Usuario = require('../models/Usuario');
const crud = require('./crud');
const { permitir } = require('../middleware/auth');
const { validarId } = require('../middleware/validar');
const esquemas = require('../validators/cadastros');
const { ErroApi, naoEncontrado } = require('../utils/erros');
const { filtroBusca } = require('../utils/listagem');
const { EM_ANDAMENTO } = require('../utils/constantes');
const rota = require('../utils/rota');

const router = express.Router();
const apenasAdmin = permitir('admin');
router.param('id', validarId);

function filtroTecnico({ busca, ativo }) {
  const filtro = filtroBusca(busca, ['nome', 'especialidade', 'telefone']);
  if (ativo !== undefined) filtro.ativo = ativo ? { $ne: false } : false;
  return filtro;
}

router.get('/:id/ordens', permitir('admin', 'atendente'), rota(async (req, res) => {
  if (!(await Tecnico.exists({ _id: req.params.id }))) throw naoEncontrado();
  res.json(await OrdemServico.find({ tecnico: req.params.id }).sort('-ordem').limit(100).populate('cliente'));
}));

router.use(crud({
  Model: Tecnico,
  esquemas: { lista: esquemas.listaTecnicos, criar: esquemas.tecnico, atualizar: esquemas.atualizarTecnico },
  filtro: filtroTecnico,
  escrever: [apenasAdmin],
  remover: [apenasAdmin],
  async antesDeAtualizar(tecnico, dados) {
    if (dados.ativo !== false || tecnico.ativo === false) return;
    if (await OrdemServico.exists({ tecnico: tecnico._id, status: { $in: EM_ANDAMENTO } })) {
      const mensagem = 'Este técnico tem ordem em andamento e não pode ser desativado';
      throw new ErroApi(409, mensagem, { ativo: mensagem });
    }
  },
 async emUso(id) {
  if (await OrdemServico.exists({
    tecnico: id,
    status: { $in: EM_ANDAMENTO }
  })) {
    return 'Este técnico possui ordens de serviço em andamento';
  }

  if (await Usuario.exists({ tecnico: id })) {
    return 'Este técnico está vinculado a um usuário';
  }

  return null;
}
}));

module.exports = router;
