// Coloca no banco os dados de demonstração usados na apresentação pelo Swagger.
//
// Todos os registros têm ID fixo. São os mesmos IDs que já aparecem preenchidos
// no "Try it out" do Swagger (openapi.json). Se mudar um ID aqui, mude lá também.
// A primeira letra repetida diz o que é: a = usuário, b = técnico, c = cliente,
// d = peça, e = ordem de serviço, f = pagamento, 9 = movimento de estoque.
//
// Pode rodar quantas vezes quiser: os registros de demonstração voltam ao estado
// inicial e o resto do banco não é tocado.
//
// Uso: npm run seed
//      node --env-file=.env scripts/popular-banco.js [nomeDoBanco]
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const Usuario = require('../models/Usuario');
const Tecnico = require('../models/Tecnico');
const Cliente = require('../models/Cliente');
const Peca = require('../models/Peca');
const OrdemServico = require('../models/OrdemServico');
const MovimentoEstoque = require('../models/MovimentoEstoque');
const Contador = require('../models/contador');
const { inicioDoDia, inicioDoMesISO, hojeISO } = require('../utils/datas');

const SENHA = 'demo123';

const ID = {
  admin: 'aaaaaaaaaaaaaaaaaaaaaa01',
  atendente: 'aaaaaaaaaaaaaaaaaaaaaa02',
  usuarioTecnico: 'aaaaaaaaaaaaaaaaaaaaaa03',
  usuarioParaExcluir: 'aaaaaaaaaaaaaaaaaaaaaa04',

  carlos: 'bbbbbbbbbbbbbbbbbbbbbb01',
  fernanda: 'bbbbbbbbbbbbbbbbbbbbbb02',
  tecnicoParaExcluir: 'bbbbbbbbbbbbbbbbbbbbbb03',

  maria: 'cccccccccccccccccccccc01',
  joao: 'cccccccccccccccccccccc02',
  clienteParaExcluir: 'cccccccccccccccccccccc03',

  tela: 'dddddddddddddddddddddd01',
  conector: 'dddddddddddddddddddddd02',
  pecaParaExcluir: 'dddddddddddddddddddddd03',

  ordemEmReparo: 'eeeeeeeeeeeeeeeeeeeeee01',
  ordemConcluida: 'eeeeeeeeeeeeeeeeeeeeee02',
  ordemParaExcluir: 'eeeeeeeeeeeeeeeeeeeeee03',
  ordemEntregue: 'eeeeeeeeeeeeeeeeeeeeee04',
  ordemAberta: 'eeeeeeeeeeeeeeeeeeeeee05',

  pagamentoEntrada: 'ffffffffffffffffffffff01',
  pagamentoConcluida: 'ffffffffffffffffffffff02',
  pagamentoEntregue: 'ffffffffffffffffffffff03'
};

const DIA = 24 * 60 * 60 * 1000;
const inicioDoMes = inicioDoDia(inicioDoMesISO()).getTime();
// Data no passado, mas sem sair do mês atual, para os números aparecerem no dashboard
const diasAtras = n => new Date(Math.max(Date.now() - n * DIA, inicioDoMes));
// Dia do calendário (meio-dia UTC), igual a como a API grava a previsão de entrega
const dia = deslocamento => new Date(new Date(`${hojeISO()}T12:00:00.000Z`).getTime() + deslocamento * DIA);

const por = (id, nome) => ({ usuario: id, usuarioNome: nome });
const ADMIN = por(ID.admin, 'Admin Demo');
const ANA = por(ID.atendente, 'Ana Souza');
const CARLOS = por(ID.usuarioTecnico, 'Carlos Mendes');

const passo = (de, para, observacao, quem, data) => ({ de, para, observacao, ...quem, data });

function dados() {
  const tecnicos = [
    { _id: ID.carlos, nome: 'Carlos Mendes', especialidade: 'Notebooks', telefone: '(73) 98888-1212', ativo: true },
    { _id: ID.fernanda, nome: 'Fernanda Lima', especialidade: 'Celulares e tablets', telefone: '(73) 98777-3434', ativo: true },
    { _id: ID.tecnicoParaExcluir, nome: 'Roberto Alves', especialidade: 'Impressoras', telefone: '(73) 98666-5656', ativo: true }
  ];

  const clientes = [
    {
      _id: ID.maria, nome: 'Maria Silva', telefone: '(73) 99999-0000', email: 'maria.silva@email.com',
      documento: '28673159059', endereco: 'Rua das Flores, 120 - Centro', observacoes: 'Prefere contato por WhatsApp'
    },
    {
      _id: ID.joao, nome: 'João Pereira', telefone: '(73) 99123-4567', email: 'joao.pereira@email.com',
      documento: '40721836526', endereco: 'Av. Brasil, 500 - Jardim'
    },
    {
      _id: ID.clienteParaExcluir, nome: 'Loja Bom Preço Ltda', telefone: '(73) 3211-4455',
      email: 'contato@bompreco.com', documento: '47319628000118', observacoes: 'Cliente sem ordens: pode ser excluído na demonstração'
    }
  ];

  const usuarios = [
    { _id: ID.admin, nome: 'Admin Demo', email: 'admin@demo.com', perfil: 'admin', tecnico: null },
    { _id: ID.atendente, nome: 'Ana Souza', email: 'atendente@demo.com', perfil: 'atendente', tecnico: null },
    { _id: ID.usuarioTecnico, nome: 'Carlos Mendes', email: 'tecnico@demo.com', perfil: 'tecnico', tecnico: ID.carlos },
    { _id: ID.usuarioParaExcluir, nome: 'Bruno Teste', email: 'bruno@demo.com', perfil: 'atendente', tecnico: null }
  ].map(usuario => ({ ...usuario, ativo: true }));

  const pecas = [
    {
      _id: ID.tela, codigo: 'DEMO-TELA-156', nome: 'Tela LCD 15.6 Full HD', categoria: 'Telas',
      fornecedor: 'Distribuidora Sul', custo: 280, preco: 450, estoque: 8, estoqueMinimo: 2
    },
    {
      _id: ID.conector, codigo: 'DEMO-USBC', nome: 'Conector de carga USB-C', categoria: 'Conectores',
      fornecedor: 'Distribuidora Sul', custo: 15, preco: 60, estoque: 1, estoqueMinimo: 5
    },
    {
      _id: ID.pecaParaExcluir, codigo: 'DEMO-PASTA', nome: 'Pasta térmica 4g', categoria: 'Insumos',
      fornecedor: 'Casa do Técnico', custo: 10, preco: 25, estoque: 30, estoqueMinimo: 5
    }
  ];

  const ordens = [
    {
      _id: ID.ordemEmReparo, cliente: ID.maria, tecnico: ID.carlos,
      equipamento: 'Notebook', marca: 'Dell', modelo: 'Inspiron 15 3520', numeroSerie: '7XK29L2',
      acessorios: 'Carregador', condicao: 'Riscos na tampa', defeito: 'Tela trincada',
      motivo: 'Caiu da mesa e a tela trincou', diagnostico: 'Tela danificada pela queda. Restante do equipamento OK.',
      status: 'EM_REPARO', prioridade: 'ALTA', previsaoEntrega: dia(3), garantiaDias: 90,
      itens: [{ peca: ID.tela, descricao: 'Tela LCD 15.6 Full HD', quantidade: 1, valorUnitario: 450 }],
      maoDeObra: 150, desconto: 0,
      pagamentos: [{ _id: ID.pagamentoEntrada, valor: 200, forma: 'PIX', data: diasAtras(2), observacao: 'Entrada', ...ANA }],
      historico: [
        passo(undefined, 'ABERTA', 'Ordem aberta', ANA, diasAtras(3)),
        passo('ABERTA', 'EM_ANALISE', 'Recebido na bancada', CARLOS, diasAtras(3)),
        passo('EM_ANALISE', 'EM_REPARO', 'Cliente aprovou o orçamento', CARLOS, diasAtras(2))
      ],
      createdAt: diasAtras(3)
    },
    {
      _id: ID.ordemConcluida, cliente: ID.joao, tecnico: ID.fernanda,
      equipamento: 'Celular', marca: 'Samsung', modelo: 'Galaxy A54', defeito: 'Não carrega',
      diagnostico: 'Conector de carga oxidado', solucao: 'Troca do conector de carga',
      status: 'CONCLUIDA', prioridade: 'NORMAL', garantiaDias: 90,
      itens: [{ peca: ID.conector, descricao: 'Conector de carga USB-C', quantidade: 1, valorUnitario: 60 }],
      maoDeObra: 90, desconto: 0,
      pagamentos: [{ _id: ID.pagamentoConcluida, valor: 150, forma: 'DINHEIRO', data: diasAtras(1), observacao: 'Pago na aprovação', ...ANA }],
      historico: [
        passo(undefined, 'ABERTA', 'Ordem aberta', ANA, diasAtras(4)),
        passo('ABERTA', 'EM_ANALISE', undefined, ADMIN, diasAtras(4)),
        passo('EM_ANALISE', 'EM_REPARO', undefined, ADMIN, diasAtras(3)),
        passo('EM_REPARO', 'CONCLUIDA', 'Pronto para retirada', ADMIN, diasAtras(1))
      ],
      dataConclusao: diasAtras(1),
      createdAt: diasAtras(4)
    },
    {
      _id: ID.ordemParaExcluir, cliente: ID.maria, tecnico: null,
      equipamento: 'Impressora', marca: 'HP', modelo: 'DeskJet 2774', defeito: 'Não puxa papel',
      status: 'ABERTA', prioridade: 'BAIXA', previsaoEntrega: dia(-2), garantiaDias: 90,
      itens: [], desconto: 0, pagamentos: [],
      historico: [passo(undefined, 'ABERTA', 'Ordem aberta', ANA, diasAtras(5))],
      createdAt: diasAtras(5)
    },
    {
      _id: ID.ordemEntregue, cliente: ID.joao, tecnico: ID.fernanda,
      equipamento: 'Tablet', marca: 'Apple', modelo: 'iPad 9ª geração', defeito: 'Bateria viciada',
      diagnostico: 'Bateria com 61% de saúde', solucao: 'Troca da bateria',
      status: 'ENTREGUE', prioridade: 'NORMAL', garantiaDias: 90,
      itens: [{ descricao: 'Bateria iPad 9 (compra avulsa)', quantidade: 1, valorUnitario: 200 }],
      maoDeObra: 100, desconto: 0,
      pagamentos: [{ _id: ID.pagamentoEntregue, valor: 300, forma: 'CARTAO_CREDITO', data: diasAtras(5), ...ANA }],
      historico: [
        passo(undefined, 'ABERTA', 'Ordem aberta', ANA, diasAtras(8)),
        passo('ABERTA', 'EM_ANALISE', undefined, ADMIN, diasAtras(8)),
        passo('EM_ANALISE', 'EM_REPARO', undefined, ADMIN, diasAtras(7)),
        passo('EM_REPARO', 'CONCLUIDA', undefined, ADMIN, diasAtras(6)),
        passo('CONCLUIDA', 'ENTREGUE', 'Cliente retirou o aparelho', ANA, diasAtras(5))
      ],
      dataConclusao: diasAtras(6), dataEntrega: diasAtras(5),
      createdAt: diasAtras(8)
    },
    {
      _id: ID.ordemAberta, cliente: ID.joao, tecnico: null,
      equipamento: 'Console', marca: 'Sony', modelo: 'PlayStation 5', defeito: 'Desliga sozinho',
      motivo: 'Desliga depois de uns 20 minutos jogando', acessorios: 'Controle e cabo HDMI',
      status: 'ABERTA', prioridade: 'URGENTE', previsaoEntrega: dia(5), garantiaDias: 90,
      itens: [], desconto: 0, pagamentos: [],
      historico: [passo(undefined, 'ABERTA', 'Ordem aberta', ANA, diasAtras(0))],
      createdAt: diasAtras(0)
    }
  ];

  const movimento = (n, peca, tipo, quantidade, saldo, motivo, quem, data, ordem) => ({
    _id: `99999999999999999999990${n}`, peca, tipo, quantidade, saldo, motivo, ordem, ...quem, createdAt: data
  });
  const movimentos = [
    movimento(1, ID.tela, 'ENTRADA', 9, 9, 'Estoque inicial', ADMIN, diasAtras(10)),
    movimento(2, ID.tela, 'SAIDA', 1, 8, 'Uso em ordem de serviço', ANA, diasAtras(3), ID.ordemEmReparo),
    movimento(3, ID.conector, 'ENTRADA', 2, 2, 'Estoque inicial', ADMIN, diasAtras(10)),
    movimento(4, ID.conector, 'SAIDA', 1, 1, 'Uso em ordem de serviço', ANA, diasAtras(4), ID.ordemConcluida),
    movimento(5, ID.pecaParaExcluir, 'ENTRADA', 30, 30, 'Estoque inicial', ADMIN, diasAtras(10))
  ];

  return { tecnicos, clientes, usuarios, pecas, ordens, movimentos };
}

// Para não apagar nada de verdade: se um e-mail, CPF/CNPJ ou código da demonstração
// já estiver em uso por outro registro, o script para e avisa.
async function verificarConflitos({ usuarios, clientes, pecas }) {
  const checagens = [
    ...usuarios.map(u => [Usuario, 'email', u.email, u._id, 'um usuário com o e-mail']),
    ...clientes.map(c => [Cliente, 'documento', c.documento, c._id, 'um cliente com o CPF/CNPJ']),
    ...pecas.map(p => [Peca, 'codigo', p.codigo, p._id, 'uma peça com o código'])
  ];
  const problemas = [];
  for (const [Model, campo, valor, id, rotulo] of checagens) {
    const outro = await Model.findOne({ [campo]: valor, _id: { $ne: id } }).select('_id');
    if (outro) problemas.push(`Já existe ${rotulo} ${valor} (id ${outro._id}).`);
  }
  if (problemas.length) {
    throw new Error(`${problemas.join('\n')}\nAltere ou apague esses registros e rode de novo.`);
  }
}

// Valida com as regras do model (e calcula o total da ordem) e grava com o ID fixo,
// substituindo a versão anterior do registro de demonstração, se existir.
async function gravar(Model, registro) {
  const doc = new Model(registro);
  await doc.validate();
  const objeto = doc.toObject();
  const agora = new Date();
  objeto.createdAt ??= agora;
  if (Model.schema.path('updatedAt')) objeto.updatedAt = agora;
  objeto.__v = 0;
  await Model.collection.replaceOne({ _id: doc._id }, objeto, { upsert: true });
}

// A ordem mantém o número que já tinha. Se for nova, pega o próximo da sequência.
async function numeroDaOrdem(id) {
  const existente = await OrdemServico.collection.findOne({ _id: new mongoose.Types.ObjectId(id) }, { projection: { ordem: 1 } });
  if (existente?.ordem) return existente.ordem;
  const contador = await Contador.findOneAndUpdate({ _id: 'ordem' }, { $inc: { seq: 1 } }, { new: true, upsert: true });
  return contador.seq;
}

async function main() {
  if (!process.env.MONGO_URI) {
    console.error('Defina MONGO_URI no arquivo .env');
    process.exit(1);
  }
  const dbName = process.argv[2];
  await mongoose.connect(process.env.MONGO_URI, dbName ? { dbName } : {});
  await Promise.all([Usuario, Cliente, Peca, OrdemServico].map(Model => Model.init()));

  const d = dados();
  await verificarConflitos(d);

  const senha = await bcrypt.hash(SENHA, 10);
  for (const tecnico of d.tecnicos) await gravar(Tecnico, tecnico);
  for (const cliente of d.clientes) await gravar(Cliente, cliente);
  for (const usuario of d.usuarios) await gravar(Usuario, { ...usuario, senha });
  for (const peca of d.pecas) await gravar(Peca, peca);

  const numeros = {};
  for (const ordem of d.ordens) {
    numeros[ordem._id] = await numeroDaOrdem(ordem._id);
    await gravar(OrdemServico, { ...ordem, ordem: numeros[ordem._id] });
  }
  for (const movimento of d.movimentos) await gravar(MovimentoEstoque, movimento);

  console.log(`\nDados de demonstração prontos (banco: ${mongoose.connection.name})\n`);
  console.log(`Logins (senha de todos: ${SENHA})`);
  console.table(d.usuarios.map(u => ({ email: u.email, perfil: u.perfil, id: u._id })));
  console.log('Ordens de serviço');
  console.table(d.ordens.map(o => ({ numero: numeros[o._id], status: o.status, equipamento: o.equipamento, id: o._id })));
  console.log('Os IDs acima já vêm preenchidos no "Try it out" do Swagger: http://localhost:3000/api-docs\n');
  await mongoose.disconnect();
}

main().catch(async e => {
  console.error('Erro:', e.message);
  await mongoose.disconnect();
  process.exit(1);
});
