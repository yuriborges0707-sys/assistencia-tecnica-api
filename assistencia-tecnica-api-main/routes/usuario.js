const express = require('express');
const bcrypt = require('bcryptjs');
const Usuario = require('../models/Usuario');
const Tecnico = require('../models/Tecnico');
const { validar, validarId } = require('../middleware/validar');
const { criarUsuario, atualizarUsuario, listaUsuarios } = require('../validators/usuario');
const { publico, ultimoAdmin, aplicarCampos } = require('../utils/usuario');
const { ErroApi, naoEncontrado } = require('../utils/erros');
const { filtroBusca, listar } = require('../utils/listagem');
const rota = require('../utils/rota');

const router = express.Router();
router.param('id', validarId);

async function validarVinculo(perfil, tecnico) {
  if (perfil !== 'tecnico') return null;
  const mensagem = 'Selecione o técnico deste usuário';
  if (!tecnico) throw new ErroApi(400, mensagem, { tecnico: mensagem });
  if (!(await Tecnico.exists({ _id: tecnico }))) {
    throw new ErroApi(400, 'Técnico não encontrado', { tecnico: 'Técnico não encontrado' });
  }
  return tecnico;
}

router.get('/', validar(listaUsuarios, 'query'), rota(async (req, res) => {
  const { busca, perfil, ativo } = req.filtros;
  const filtro = filtroBusca(busca, ['nome', 'email']);
  if (perfil) filtro.perfil = perfil;
  if (ativo !== undefined) filtro.ativo = ativo ? { $ne: false } : false;

  const { itens, total, paginas } = await listar(Usuario, filtro, req.filtros, { ordem: 'nome' });
  res.set('X-Total-Count', String(total));
  res.set('X-Total-Pages', String(paginas));
  res.json(itens.map(publico));
}));

router.get('/:id', rota(async (req, res) => {
  const usuario = await Usuario.findById(req.params.id);
  if (!usuario) throw naoEncontrado();
  res.json(publico(usuario));
}));

router.post('/', validar(criarUsuario), rota(async (req, res) => {
  const { nome, email, senha, perfil, tecnico } = req.dados;
  const vinculo = await validarVinculo(perfil, tecnico);
  const usuario = await Usuario.create({
    nome, email, perfil, tecnico: vinculo, senha: await bcrypt.hash(senha, 10)
  });
  res.status(201).json(publico(usuario));
}));

router.put('/:id', validar(atualizarUsuario), rota(async (req, res) => {
  const usuario = await Usuario.findById(req.params.id);
  if (!usuario) throw naoEncontrado();

  const { perfil, tecnico, ativo } = req.dados;
  const perdeAdmin = (perfil !== undefined && perfil !== 'admin') || ativo === false;
  if (perdeAdmin && await ultimoAdmin(usuario)) {
    throw new ErroApi(409, 'Este é o único administrador: promova outro usuário antes');
  }
  if (ativo === false && String(usuario._id) === req.usuario.id) {
    throw new ErroApi(409, 'Você não pode desativar a própria conta');
  }

  const perfilFinal = perfil ?? usuario.perfil;
  const tecnicoFinal = tecnico !== undefined ? tecnico : usuario.tecnico;
  usuario.tecnico = await validarVinculo(perfilFinal, tecnicoFinal);

  await aplicarCampos(usuario, req.dados);
  if (perfil !== undefined) usuario.perfil = perfil;
  if (ativo !== undefined) usuario.ativo = ativo;

  await usuario.save();
  res.json(publico(usuario));
}));

router.delete('/:id', rota(async (req, res) => {
  const usuario = await Usuario.findById(req.params.id);
  if (!usuario) throw naoEncontrado();
  if (await ultimoAdmin(usuario)) {
    throw new ErroApi(409, 'Este é o único administrador: promova outro usuário antes de apagá-lo');
  }
  await usuario.deleteOne();
  res.json({ mensagem: 'Registro removido com sucesso' });
}));

module.exports = router;
