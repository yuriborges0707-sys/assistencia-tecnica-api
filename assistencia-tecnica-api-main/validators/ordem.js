const { z, opcional, texto, id, dinheiro, inteiro, data, dataTexto, booleanoQuery, paginacao } = require('./comum');
const { STATUS, PRIORIDADES, FORMAS_PAGAMENTO } = require('../utils/constantes');

const status = z.enum(STATUS, { error: 'Status inválido' });

const item = z.object({
  peca: opcional(id('a peça')),
  descricao: opcional(texto('a descrição', 160)),
  quantidade: inteiro('A quantidade', 1, 9999),
  valorUnitario: opcional(dinheiro('O valor unitário'))
}).superRefine((dados, ctx) => {
  if (dados.peca) return;
  if (!dados.descricao) ctx.addIssue({ code: 'custom', path: ['descricao'], message: 'Informe a descrição' });
  if (dados.valorUnitario === undefined || dados.valorUnitario === null) {
    ctx.addIssue({ code: 'custom', path: ['valorUnitario'], message: 'Informe o valor' });
  }
});

const campos = {
  cliente: id('o cliente'),
  tecnico: opcional(id('o técnico')),
  equipamento: texto('o equipamento'),
  marca: opcional(texto('a marca', 60)),
  modelo: opcional(texto('o modelo', 80)),
  numeroSerie: opcional(texto('o número de série', 60)),
  acessorios: opcional(texto('os acessórios', 200)),
  condicao: opcional(texto('a condição do aparelho', 300)),
  defeito: texto('o defeito', 200),
  motivo: opcional(texto('o relato do cliente', 1000)),
  observacoes: opcional(texto('a observação', 1000)),
  prioridade: z.enum(PRIORIDADES, { error: 'Prioridade inválida' }).optional(),
  previsaoEntrega: opcional(data),
  garantiaDias: inteiro('A garantia', 0, 730).optional(),
  maoDeObra: dinheiro('A mão de obra').optional(),
  desconto: dinheiro('O desconto').optional(),
  itens: z.array(item, { error: 'Itens inválidos' }).max(50, 'Limite de 50 itens por ordem').optional()
};

const criarOrdem = z.object(campos);
const atualizarOrdem = criarOrdem.partial();

const mudarStatus = z.object({
  status,
  observacao: opcional(texto('a observação', 500))
});

const laudo = z.object({
  diagnostico: opcional(texto('o diagnóstico', 1000)),
  solucao: opcional(texto('a solução', 1000)),
  observacoes: opcional(texto('a observação', 1000))
});

const pagamento = z.object({
  valor: z.number({ error: 'Informe o valor' })
    .min(0.01, 'O valor deve ser maior que zero')
    .max(9999999.99, 'O valor é muito alto')
    .transform(valor => Math.round(valor * 100) / 100),
  forma: z.enum(FORMAS_PAGAMENTO, { error: 'Selecione a forma de pagamento' }),
  observacao: opcional(texto('a observação', 200))
});

const listaOrdens = z.object({
  ...paginacao,
  status: status.optional(),
  grupo: z.enum(['andamento', 'encerradas'], { error: 'Grupo inválido' }).optional(),
  cliente: id('o cliente').optional(),
  tecnico: id('o técnico').optional(),
  prioridade: z.enum(PRIORIDADES, { error: 'Prioridade inválida' }).optional(),
  atrasadas: booleanoQuery.optional(),
  de: dataTexto.optional(),
  ate: dataTexto.optional()
});

const periodo = z.object({
  de: dataTexto.optional(),
  ate: dataTexto.optional()
}).refine(({ de, ate }) => !de || !ate || de <= ate, {
  path: ['ate'],
  message: 'A data final deve ser depois da inicial'
});

module.exports = { criarOrdem, atualizarOrdem, mudarStatus, laudo, pagamento, listaOrdens, periodo };
