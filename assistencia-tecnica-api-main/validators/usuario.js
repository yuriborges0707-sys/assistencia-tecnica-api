const { z, opcional, texto, email, senha, id, booleanoQuery, paginacao } = require('./comum');
const { PERFIS } = require('../utils/constantes');

const perfil = z.enum(PERFIS, { error: 'Perfil inválido' });

const nomeCompleto = texto('o nome completo').refine(
  nome => nome.split(/\s+/).length >= 2,
  'Informe nome e sobrenome'
);

const registro = z.object({ nome: nomeCompleto, email, senha });

const login = z.object({
  email,
  senha: z.string({ error: 'Informe a senha' }).min(1, 'Informe a senha').max(72, 'Senha inválida')
});

const conta = z.object({
  nome: texto('o nome').optional(),
  email: email.optional(),
  senha: senha.optional(),
  senhaAtual: z.string({ error: 'Informe a senha atual' }).max(72, 'Senha inválida').optional()
});

const criarUsuario = z.object({
  nome: nomeCompleto,
  email,
  senha,
  perfil: perfil.default('atendente'),
  tecnico: opcional(id('o técnico'))
});

const atualizarUsuario = z.object({
  nome: texto('o nome').optional(),
  email: email.optional(),
  senha: senha.optional(),
  perfil: perfil.optional(),
  tecnico: opcional(id('o técnico')),
  ativo: z.boolean({ error: 'Valor inválido' }).optional()
});

const listaUsuarios = z.object({
  ...paginacao,
  perfil: perfil.optional(),
  ativo: booleanoQuery.optional()
});

module.exports = { registro, login, conta, criarUsuario, atualizarUsuario, listaUsuarios };
