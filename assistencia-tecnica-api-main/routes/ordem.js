const express = require('express');
const Cliente = require('../models/Cliente');
const OrdemServico = require('../models/OrdemServico');
const { permitir, SEM_PERMISSAO } = require('../middleware/auth');
const { validar } = require('../middleware/validar');
const esquemas = require('../validators/ordem');
const servico = require('../services/ordem');
const { ErroApi, naoEncontrado } = require('../utils/erros');
const { escaparRegex, listar, responderLista } = require('../utils/listagem');
const { inicioDoDia, fimDoDia, hojeISO } = require('../utils/datas');
const { STATUS, EM_ANDAMENTO, ENCERRADAS } = require('../utils/constantes');
const rota = require('../utils/rota');

const router = express.Router();
const gerenciar = permitir('admin', 'atendente');
const apenasAdmin = permitir('admin');
const ID_VALIDO = /^[a-f\d]{24}$/i;

function escopo(usuario) {
  if (usuario.perfil !== 'tecnico') return {};
  return usuario.tecnico ? { tecnico: usuario.tecnico } : { _id: null };
}

function podeAcessar(usuario, ordem) {
  if (usuario.perfil !== 'tecnico') return true;
  const tecnicoDaOrdem = ordem.tecnico?._id ?? ordem.tecnico;
  return !!usuario.tecnico && String(tecnicoDaOrdem) === String(usuario.tecnico);
}

async function montarFiltro(filtros, usuario) {
  const { status, grupo, cliente, tecnico, prioridade, atrasadas, de, ate, busca } = filtros;
  const filtro = escopo(usuario);

  if (status) filtro.status = status;
  else if (grupo) filtro.status = { $in: grupo === 'andamento' ? EM_ANDAMENTO : ENCERRADAS };
  if (cliente) filtro.cliente = cliente;
  if (tecnico && usuario.perfil !== 'tecnico') filtro.tecnico = tecnico;
  if (prioridade) filtro.prioridade = prioridade;
  if (atrasadas) {
    filtro.status = { $in: EM_ANDAMENTO };
    filtro.previsaoEntrega = { $lt: inicioDoDia(hojeISO()) };
  }
  if (de || ate) {
    filtro.createdAt = {
      ...(de && { $gte: inicioDoDia(de) }),
      ...(ate && { $lte: fimDoDia(ate) })
    };
  }

  if (busca) {
    const regex = new RegExp(escaparRegex(busca), 'i');
    const clientes = await Cliente.find({ $or: [{ nome: regex }, { telefone: regex }] }).select('_id').limit(200);
    const condicoes = ['equipamento', 'marca', 'modelo', 'numeroSerie', 'defeito'].map(campo => ({ [campo]: regex }));
    condicoes.push({ cliente: { $in: clientes.map(c => c._id) } });
    const numero = Number(busca.replace('#', ''));
    if (Number.isInteger(numero) && numero > 0) condicoes.push({ ordem: numero });
    filtro.$or = condicoes;
  }

  return filtro;
}

router.param('id', async (req, res, next, id) => {
  if (!ID_VALIDO.test(id)) return res.status(400).json({ erro: 'Identificador inválido' });
  try {
    const ordem = await OrdemServico.findById(id).populate('cliente tecnico');
    if (!ordem) throw naoEncontrado();
    if (!podeAcessar(req.usuario, ordem)) return res.status(403).json({ erro: SEM_PERMISSAO });
    req.ordem = ordem;
    next();
  } catch (e) { next(e); }
});

router.get('/', validar(esquemas.listaOrdens, 'query'), rota(async (req, res) => {
  const filtro = await montarFiltro(req.filtros, req.usuario);
  responderLista(res, await listar(OrdemServico, filtro, req.filtros, {
    ordem: '-ordem',
    populate: 'cliente tecnico'
  }));
}));

router.get('/resumo', rota(async (req, res) => {
  const grupos = await OrdemServico.aggregate([
    { $match: escopo(req.usuario) },
    { $group: { _id: '$status', total: { $sum: 1 } } }
  ]);
  const porStatus = Object.fromEntries(STATUS.map(status => [
    status,
    grupos.find(grupo => grupo._id === status)?.total ?? 0
  ]));
  const somar = lista => lista.reduce((total, status) => total + porStatus[status], 0);
  res.json({ porStatus, andamento: somar(EM_ANDAMENTO), encerradas: somar(ENCERRADAS) });
}));

router.get('/ordem/:numero', rota(async (req, res) => {
  const numero = Number(req.params.numero);
  if (!Number.isInteger(numero) || numero < 1) throw new ErroApi(400, 'Número da ordem inválido');

  const ordem = await OrdemServico.findOne({ ordem: numero }).populate('cliente tecnico');
  if (!ordem) throw naoEncontrado();
  if (!podeAcessar(req.usuario, ordem)) throw new ErroApi(403, SEM_PERMISSAO);
  res.json(ordem);
}));

router.get('/:id', (req, res) => res.json(req.ordem));

router.post('/', gerenciar, validar(esquemas.criarOrdem), rota(async (req, res) => {
  res.status(201).json(await servico.criar(req.dados, req.usuario));
}));

router.put('/:id', gerenciar, validar(esquemas.atualizarOrdem), rota(async (req, res) => {
  res.json(await servico.atualizar(req.ordem, req.dados, req.usuario));
}));

router.patch('/:id/status', validar(esquemas.mudarStatus), rota(async (req, res) => {
  const { status, observacao } = req.dados;
  res.json(await servico.mudarStatus(req.ordem, status, observacao, req.usuario));
}));

router.patch('/:id/concluir', rota(async (req, res) => {
  res.json(await servico.mudarStatus(req.ordem, 'CONCLUIDA', undefined, req.usuario));
}));

router.patch('/:id/laudo', validar(esquemas.laudo), rota(async (req, res) => {
  res.json(await servico.atualizarLaudo(req.ordem, req.dados));
}));

router.post('/:id/pagamentos', gerenciar, validar(esquemas.pagamento), rota(async (req, res) => {
  res.status(201).json(await servico.registrarPagamento(req.ordem, req.dados, req.usuario));
}));

router.delete('/:id/pagamentos/:pagamentoId', apenasAdmin, rota(async (req, res) => {
  if (!ID_VALIDO.test(req.params.pagamentoId)) throw new ErroApi(400, 'Identificador inválido');
  res.json(await servico.estornarPagamento(req.ordem, req.params.pagamentoId));
}));

router.delete('/:id', apenasAdmin, rota(async (req, res) => {
  await servico.excluir(req.ordem, req.usuario);
  res.json({ mensagem: 'Registro removido com sucesso' });
}));

module.exports = router;
