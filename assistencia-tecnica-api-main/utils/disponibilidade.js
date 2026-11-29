const OrdemServico = require('../models/OrdemServico');
const Tecnico = require('../models/Tecnico');
const { ErroApi } = require('./erros');
const { EM_ANDAMENTO } = require('./constantes');

async function garantirTecnicoDisponivel(tecnicoId, ordemId) {
  const tecnico = await Tecnico.findById(tecnicoId);
  if (!tecnico) {
    throw new ErroApi(400, 'Técnico não encontrado', { tecnico: 'Técnico não encontrado' });
  }
  if (tecnico.ativo === false) {
    throw new ErroApi(409, 'Este técnico está inativo', { tecnico: 'Este técnico está inativo' });
  }

  const filtro = { tecnico: tecnicoId, status: { $in: EM_ANDAMENTO } };
  if (ordemId) filtro._id = { $ne: ordemId };

  if (await OrdemServico.exists(filtro)) {
    const mensagem = 'Técnico indisponível: já está em uma ordem de serviço em andamento';
    throw new ErroApi(409, mensagem, { tecnico: mensagem });
  }
}

module.exports = { garantirTecnicoDisponivel };
