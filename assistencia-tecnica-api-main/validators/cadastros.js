const { z, opcional, texto, email, telefone, documento, dinheiro, inteiro, booleanoQuery, paginacao } = require('./comum');
const { TIPOS_MOVIMENTO } = require('../utils/constantes');

const cliente = z.object({
  nome: texto('o nome'),
  telefone,
  email: opcional(email),
  documento: opcional(documento),
  endereco: opcional(texto('o endereço', 200)),
  observacoes: opcional(texto('a observação', 500))
});

const tecnico = z.object({
  nome: texto('o nome'),
  especialidade: opcional(texto('a especialidade', 80)),
  telefone: opcional(telefone),
  ativo: z.boolean({ error: 'Valor inválido' }).optional()
});

const peca = z.object({
  codigo: opcional(texto('o código', 40)),
  nome: texto('o nome'),
  categoria: opcional(texto('a categoria', 60)),
  fornecedor: opcional(texto('o fornecedor', 120)),
  custo: dinheiro('O custo').optional(),
  preco: dinheiro('O preço'),
  estoque: inteiro('O estoque', 0, 999999).optional(),
  estoqueMinimo: inteiro('O estoque mínimo', 0, 999999).optional()
});

const atualizarPeca = peca.omit({ estoque: true }).partial();

const movimento = z.object({
  tipo: z.enum(TIPOS_MOVIMENTO, { error: 'Tipo de movimento inválido' }),
  quantidade: inteiro('A quantidade', 0, 999999),
  motivo: opcional(texto('o motivo', 200))
}).superRefine((dados, ctx) => {
  if (dados.tipo !== 'AJUSTE' && dados.quantidade < 1) {
    ctx.addIssue({ code: 'custom', path: ['quantidade'], message: 'A quantidade deve ser no mínimo 1' });
  }
  if (dados.tipo !== 'ENTRADA' && !dados.motivo) {
    ctx.addIssue({ code: 'custom', path: ['motivo'], message: 'Informe o motivo' });
  }
});

const listaClientes = z.object(paginacao);
const listaTecnicos = z.object({ ...paginacao, ativo: booleanoQuery.optional() });
const listaPecas = z.object({ ...paginacao, baixo: booleanoQuery.optional() });

module.exports = {
  cliente,
  atualizarCliente: cliente.partial(),
  tecnico,
  atualizarTecnico: tecnico.partial(),
  peca,
  atualizarPeca,
  movimento,
  listaClientes,
  listaTecnicos,
  listaPecas
};
