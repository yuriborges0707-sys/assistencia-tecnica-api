const opcoesDe = mapa => Object.entries(mapa).map(([valor, texto]) => ({ valor, texto }));
const OPCOES_PERFIL = opcoesDe(PERFIS);

async function camposOrdem(ordem) {
  const [clientes, tecnicos, pecas] = await Promise.all([
    api.get('/cliente/v1', { params: { limite: 100 } }),
    api.get('/tecnico/v1', { params: { limite: 100, ativo: true } }),
    api.get('/peca/v1', { params: { limite: 100 } })
  ]);

  const incluir = (lista, atual) => (atual && !lista.some(i => i._id === atual._id) ? [...lista, atual] : lista);
  const listaClientes = incluir(clientes.data, ordem?.cliente);
  const listaTecnicos = incluir(tecnicos.data, ordem?.tecnico);
  const previsaoAtual = dataParaInput(ordem?.previsaoEntrega);

  return {
    pecas: pecas.data,
    clientes: listaClientes,
    campos: [
      { tipo: 'titulo', rotulo: 'Atendimento' },
      { nome: 'cliente', rotulo: 'Cliente', tipo: 'select', required: true, vazio: 'Selecione...',
        opcoes: listaClientes.map(c => ({ valor: c._id, texto: c.telefone ? `${c.nome} · ${c.telefone}` : c.nome })),
        valor: ordem?.cliente?._id },
      { nome: 'tecnico', rotulo: 'Técnico', tipo: 'select', vazio: 'Sem técnico',
        opcoes: listaTecnicos.map(t => ({ valor: t._id, texto: t.especialidade ? `${t.nome} · ${t.especialidade}` : t.nome })),
        valor: ordem?.tecnico?._id ?? '' },
      { nome: 'prioridade', rotulo: 'Prioridade', tipo: 'select', largura: 'col-sm-6', opcoes: opcoesDe(PRIORIDADES), padrao: 'NORMAL', valor: ordem?.prioridade ?? 'NORMAL' },
      { nome: 'previsaoEntrega', rotulo: 'Previsão de entrega', tipo: 'date', largura: 'col-sm-6', valor: previsaoAtual,
        validar: data => (data < hojeISO() && data !== previsaoAtual ? 'A data não pode estar no passado' : '') },

      { tipo: 'titulo', rotulo: 'Aparelho' },
      { nome: 'equipamento', rotulo: 'Equipamento', required: true, maximo: 120, largura: 'col-sm-6' },
      { nome: 'marca', rotulo: 'Marca', maximo: 60, largura: 'col-sm-6' },
      { nome: 'modelo', rotulo: 'Modelo', maximo: 80, largura: 'col-sm-6' },
      { nome: 'numeroSerie', rotulo: 'Número de série', maximo: 60, largura: 'col-sm-6' },
      { nome: 'acessorios', rotulo: 'Acessórios recebidos', maximo: 200, largura: 'col-sm-6' },
      { nome: 'condicao', rotulo: 'Estado do aparelho', maximo: 300, largura: 'col-sm-6' },

      { tipo: 'titulo', rotulo: 'Problema' },
      { nome: 'defeito', rotulo: 'Defeito', required: true, maximo: 200 },
      { nome: 'motivo', rotulo: 'Relato do cliente', tipo: 'textarea', maximo: 1000 },

      { tipo: 'titulo', rotulo: 'Peças e serviços' },
      { tipo: 'itens' },

      { tipo: 'titulo', rotulo: 'Valores' },
      { nome: 'maoDeObra', rotulo: 'Mão de obra (R$)', tipo: 'number', min: 0, max: 9999999.99, step: '0.01', largura: 'col-sm-4', valorVazio: 0 },
      { nome: 'desconto', rotulo: 'Desconto (R$)', tipo: 'number', min: 0, max: 9999999.99, step: '0.01', largura: 'col-sm-4', valorVazio: 0 },
      { nome: 'garantiaDias', rotulo: 'Garantia (dias)', tipo: 'number', inteiro: true, min: 0, max: 730, step: '1', largura: 'col-sm-4', padrao: 90, valorVazio: 0 },
      { nome: 'observacoes', rotulo: 'Observações', tipo: 'textarea', maximo: 1000 }
    ]
  };
}

async function abrirFormularioOrdem(ordem = null) {
  let montagem;
  try {
    montagem = await camposOrdem(ordem);
  } catch (erro) {
    avisar(mensagemErro(erro), 'erro');
    return;
  }
  if (!montagem.clientes.length) {
    avisar('Cadastre um cliente antes de abrir uma ordem.', 'erro');
    return;
  }

  abrirFormulario({
    titulo: ordem ? `Editar OS #${ordem.ordem}` : 'Nova ordem',
    campos: montagem.campos,
    registro: ordem,
    pecas: montagem.pecas,
    textoSalvar: ordem ? 'Salvar' : 'Abrir ordem',
    extraHtml: '<div class="total-gaveta"><span>Total da ordem</span><strong id="total-ordem">R$ 0,00</strong></div>',
    salvar: async dados => (ordem
      ? api.put(`/ordem/v1/${ordem._id}`, dados)
      : api.post('/ordem/v1', dados)).then(resposta => resposta.data),
    depois(salva) {
      avisar(ordem ? 'Alterações salvas.' : `OS #${salva.ordem} aberta.`);
      if (location.hash === `#ordem/${salva._id}`) abrirOrdem(salva._id);
      else location.hash = `#ordem/${salva._id}`;
    }
  });
}

async function camposUsuario(registro) {
  const { data: tecnicos } = await api.get('/tecnico/v1', { params: { limite: 100 } });
  const ehTecnico = registro?.perfil === 'tecnico';
  return [
    { nome: 'nome', rotulo: 'Nome completo', required: true, maximo: 120, autocomplete: 'off',
      validar: nome => (!registro && nome.split(/\s+/).length < 2 ? 'Informe nome e sobrenome' : '') },
    { nome: 'email', rotulo: 'E-mail', tipo: 'email', required: true, maximo: 160, autocomplete: 'off' },
    { nome: 'perfil', rotulo: 'Perfil', tipo: 'select', opcoes: OPCOES_PERFIL, padrao: 'atendente', valor: registro?.perfil ?? 'atendente' },
    { nome: 'tecnico', rotulo: 'Técnico vinculado', tipo: 'select', vazio: 'Selecione...', oculto: !ehTecnico,
      required: () => $('campo-perfil')?.value === 'tecnico',
      opcoes: tecnicos.map(t => ({ valor: t._id, texto: t.nome })), valor: registro?.tecnico ?? '' },
    { nome: 'senha', rotulo: registro ? 'Nova senha' : 'Senha', tipo: 'password', required: !registro, minimo: 6, maximo: 72,
      autocomplete: 'new-password', ajuda: registro ? 'Deixe em branco para manter a atual.' : 'Mínimo de 6 caracteres.' },
    ...(registro ? [{ nome: 'ativo', rotulo: 'Conta ativa', tipo: 'checkbox', padrao: true }] : [])
  ];
}

const aoMudarPerfil = campo => {
  if (campo.name !== 'perfil') return;
  const bloco = $('modal-campos').querySelector('[data-bloco="tecnico"]');
  bloco.hidden = campo.value !== 'tecnico';
  if (bloco.hidden) $('campo-tecnico').value = '';
};

const RECURSOS = {
  ordens: {
    menu: 'Ordens', icone: 'bi-clipboard-check', titulo: 'Ordens de serviço', novo: 'Nova ordem',
    singular: 'ordem', plural: 'ordens', url: '/ordem/v1', dicaBusca: 'Nº, cliente, aparelho ou série',
    ver: ['admin', 'atendente', 'tecnico'], editar: ['admin', 'atendente'],
    colunas: [
      { rotulo: 'Ordem', html: o => `<a class="num-ordem" href="#ordem/${esc(o._id)}">#${ouTraco(o.ordem)}</a>` },
      { rotulo: 'Aparelho', classe: 'coluna-aparelho', html: o => dupla([o.equipamento, o.marca, o.modelo].filter(Boolean).join(' '), o.defeito) },
      { rotulo: 'Cliente', classe: 'coluna-cliente',
        html: o => `${rotuloMovel('bi-person', 'Cliente')}${dupla(o.cliente?.nome, o.cliente?.telefone)}` },
      { rotulo: 'Técnico', classe: 'coluna-tecnico',
        html: o => `${rotuloMovel('bi-tools', 'Técnico')}${o.tecnico?.nome ? `<span title="${esc(o.tecnico.nome)}">${esc(o.tecnico.nome)}</span>` : '<span class="apagado">Sem técnico</span>'}` },
      { rotulo: 'Status', classe: 'coluna-status', html: o => `${seloStatus(o.status)}${o.atrasada ? '<span class="tag-atraso"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i>Atrasada</span>' : ''}` },
      { rotulo: 'Valor', classe: 'text-end valor', html: o => (o.valor ? moeda(o.valor) : '-') }
    ],
    canais() {
      const grupo = estadoLista.lado === 'andamento' ? EM_ANDAMENTO : ENCERRADAS;
      return [
        { id: '', rotulo: 'Todas', params: { grupo: estadoLista.lado } },
        ...grupo.map(s => ({ id: s, rotulo: STATUS[s], led: s, params: { status: s } }))
      ];
    },
    async totais() {
      const { data } = await api.get('/ordem/v1/resumo');
      return { '': data[estadoLista.lado], ...data.porStatus };
    },
    vazio(canal) {
      if (canal.id) return ['Nenhuma ordem neste status.', 'Selecione outro canal para ver mais ordens.'];
      return estadoLista.lado === 'andamento'
        ? ['Nenhuma ordem em andamento.', 'Abra uma nova ordem quando um aparelho chegar.']
        : ['Nenhuma ordem encerrada.', 'Ordens concluídas, entregues ou canceladas aparecem aqui.'];
    },
    abrirNovo: () => abrirFormularioOrdem(),
    acoes(o) {
      const para = proximaEtapa(o.status);
      const proxima = para
        ? `<button type="button" class="btn btn-tecla btn-pequeno btn-concluir" data-acao="avancar" data-id="${esc(o._id)}"><i class="bi ${acaoDaTransicao(o.status, para).icone}" aria-hidden="true"></i>${esc(acaoDaTransicao(o.status, para).rotulo)}</button>`
        : '';
      return `${proxima}${linkIcone(`#ordem/${o._id}`, 'bi-eye', `Ver OS ${o.ordem}`)}`;
    },
    aoClicar(acao, item) {
      if (acao === 'avancar') pedirMudancaStatus(item, proximaEtapa(item.status), () => carregarLista());
    }
  },

  clientes: {
    menu: 'Clientes', icone: 'bi-people', titulo: 'Clientes', novo: 'Novo cliente',
    singular: 'cliente', plural: 'clientes', url: '/cliente/v1', dicaBusca: 'Nome, telefone, e-mail ou CPF/CNPJ',
    ver: ['admin', 'atendente'], editar: ['admin', 'atendente'],
    colunas: [
      { rotulo: 'Nome', classe: 'principal-texto', html: c => `<a class="link-forte" href="#cliente/${esc(c._id)}">${ouTraco(c.nome)}</a>` },
      { rotulo: 'Telefone', html: c => ouTraco(c.telefone) },
      { rotulo: 'E-mail', html: c => ouTraco(c.email) },
      { rotulo: 'CPF/CNPJ', html: c => (c.documento ? esc(mascaraDocumento(c.documento)) : '-') }
    ],
    canais: () => [{ id: '', rotulo: 'Cadastrados', params: {} }],
    vazio: () => ['Nenhum cliente encontrado.', 'Cadastre um cliente para abrir a primeira ordem.'],
    campos: [
      { nome: 'nome', rotulo: 'Nome', required: true, maximo: 120 },
      { nome: 'telefone', rotulo: 'Telefone', tipo: 'tel', mascara: 'telefone', required: true, largura: 'col-sm-6', inputmode: 'tel' },
      { nome: 'documento', rotulo: 'CPF ou CNPJ', mascara: 'documento', largura: 'col-sm-6', inputmode: 'numeric' },
      { nome: 'email', rotulo: 'E-mail', tipo: 'email', maximo: 160 },
      { nome: 'endereco', rotulo: 'Endereço', maximo: 200 },
      { nome: 'observacoes', rotulo: 'Observações', tipo: 'textarea', maximo: 500 }
    ],
    nomeDe: c => c.nome,
    acoes: c => `${linkIcone(`#cliente/${c._id}`, 'bi-eye', `Ver ${c.nome}`)}${botaoIcone('editar', c._id, 'bi-pencil', `Editar ${c.nome}`)}${botaoIcone('excluir', c._id, 'bi-trash3', `Excluir ${c.nome}`, 'btn-excluir')}`
  },

  tecnicos: {
    menu: 'Técnicos', icone: 'bi-tools', titulo: 'Técnicos', novo: 'Novo técnico',
    singular: 'técnico', plural: 'técnicos', url: '/tecnico/v1', dicaBusca: 'Nome, especialidade ou telefone',
    ver: ['admin', 'atendente', 'tecnico'], editar: ['admin'],
    colunas: [
      { rotulo: 'Nome', classe: 'principal-texto', html: t => ouTraco(t.nome) },
      { rotulo: 'Especialidade', html: t => ouTraco(t.especialidade) },
      { rotulo: 'Telefone', html: t => ouTraco(t.telefone) },
      { rotulo: 'Situação', html: t => (t.ativo !== false ? selo('ativo', 'Ativo') : selo('inativo', 'Inativo')) }
    ],
    canais: () => [
      { id: '', rotulo: 'Todos', params: {} },
      { id: 'ativos', rotulo: 'Ativos', led: 'ativo', params: { ativo: true } },
      { id: 'inativos', rotulo: 'Inativos', led: 'inativo', params: { ativo: false } }
    ],
    vazio: () => ['Nenhum técnico encontrado.', 'Cadastre um técnico para atribuir às ordens.'],
    campos: [
      { nome: 'nome', rotulo: 'Nome', required: true, maximo: 120 },
      { nome: 'especialidade', rotulo: 'Especialidade', maximo: 80, largura: 'col-sm-6' },
      { nome: 'telefone', rotulo: 'Telefone', tipo: 'tel', mascara: 'telefone', largura: 'col-sm-6', inputmode: 'tel' },
      { nome: 'ativo', rotulo: 'Disponível para novas ordens', tipo: 'checkbox', padrao: true }
    ],
    nomeDe: t => t.nome,
    acoes: t => (ehAdmin()
      ? `${botaoIcone('editar', t._id, 'bi-pencil', `Editar ${t.nome}`)}${botaoIcone('excluir', t._id, 'bi-trash3', `Excluir ${t.nome}`, 'btn-excluir')}`
      : '')
  },

  pecas: {
    menu: 'Estoque', icone: 'bi-box-seam', titulo: 'Estoque de peças', novo: 'Nova peça',
    singular: 'peça', plural: 'peças', url: '/peca/v1', dicaBusca: 'Nome, código, categoria ou fornecedor',
    ver: ['admin', 'atendente', 'tecnico'], editar: ['admin', 'atendente'],
    colunas: [
      { rotulo: 'Peça', classe: 'principal-texto', html: p => dupla(p.nome, p.codigo) },
      { rotulo: 'Categoria', html: p => ouTraco(p.categoria) },
      { rotulo: 'Preço', classe: 'text-end valor', html: p => moeda(p.preco) },
      { rotulo: 'Estoque', classe: 'text-end', html: p => `<span class="saldo ${p.estoque <= p.estoqueMinimo ? 'saldo-baixo' : ''}">${esc(p.estoque)}</span>` },
      { rotulo: 'Mínimo', classe: 'text-end', html: p => esc(p.estoqueMinimo) }
    ],
    canais: () => [
      { id: '', rotulo: 'Todas', params: {} },
      { id: 'baixo', rotulo: 'Estoque baixo', led: 'AGUARDANDO_PECA', params: { baixo: true } }
    ],
    vazio: () => ['Nenhuma peça encontrada.', 'Cadastre as peças para usar nas ordens de serviço.'],
    campos: [
      { nome: 'nome', rotulo: 'Nome', required: true, maximo: 120 },
      { nome: 'codigo', rotulo: 'Código', maximo: 40, largura: 'col-sm-6' },
      { nome: 'categoria', rotulo: 'Categoria', maximo: 60, largura: 'col-sm-6' },
      { nome: 'fornecedor', rotulo: 'Fornecedor', maximo: 120 },
      { nome: 'custo', rotulo: 'Custo (R$)', tipo: 'number', min: 0, max: 9999999.99, step: '0.01', largura: 'col-sm-6', valorVazio: 0 },
      { nome: 'preco', rotulo: 'Preço de venda (R$)', tipo: 'number', required: true, min: 0, max: 9999999.99, step: '0.01', largura: 'col-sm-6' },
      { nome: 'estoque', rotulo: 'Estoque inicial', tipo: 'number', inteiro: true, min: 0, max: 999999, step: '1', largura: 'col-sm-6', valorVazio: 0, soNovo: true },
      { nome: 'estoqueMinimo', rotulo: 'Estoque mínimo', tipo: 'number', inteiro: true, min: 0, max: 999999, step: '1', largura: 'col-sm-6', valorVazio: 0 }
    ],
    nomeDe: p => p.nome,
    acoes(p) {
      if (!podeGerenciar()) return '';
      return `${botaoIcone('movimentar', p._id, 'bi-arrow-left-right', `Movimentar ${p.nome}`)}${botaoIcone('editar', p._id, 'bi-pencil', `Editar ${p.nome}`)}${ehAdmin() ? botaoIcone('excluir', p._id, 'bi-trash3', `Excluir ${p.nome}`, 'btn-excluir') : ''}`;
    },
    aoClicar(acao, item) {
      if (acao === 'movimentar') abrirMovimento(item);
    }
  },

  usuarios: {
    menu: 'Usuários', icone: 'bi-person-gear', titulo: 'Usuários', novo: 'Novo usuário',
    singular: 'usuário', plural: 'usuários', url: '/usuario/v1', dicaBusca: 'Nome ou e-mail',
    ver: ['admin'], editar: ['admin'],
    colunas: [
      { rotulo: 'Nome', classe: 'principal-texto', html: u => ouTraco(u.nome) },
      { rotulo: 'E-mail', html: u => ouTraco(u.email) },
      { rotulo: 'Perfil', html: u => selo(u.perfil, PERFIS[u.perfil] ?? u.perfil) },
      { rotulo: 'Situação', html: u => (u.ativo !== false ? selo('ativo', 'Ativa') : selo('inativo', 'Desativada')) }
    ],
    canais: () => [
      { id: '', rotulo: 'Todos', params: {} },
      { id: 'admin', rotulo: 'Administradores', led: 'admin', params: { perfil: 'admin' } },
      { id: 'atendente', rotulo: 'Atendentes', led: 'atendente', params: { perfil: 'atendente' } },
      { id: 'tecnico', rotulo: 'Técnicos', led: 'tecnico', params: { perfil: 'tecnico' } }
    ],
    vazio: () => ['Nenhum usuário encontrado.', 'Tente outro filtro ou crie um novo usuário.'],
    montarCampos: camposUsuario,
    aoAlterar: aoMudarPerfil,
    nomeDe: u => u.nome,
    bloqueado: u => String(u._id) === String(usuario.id),
    acoes(u) {
      if (this.bloqueado(u)) return '<span class="apagado small align-self-center">Você</span>';
      return `${botaoIcone('editar', u._id, 'bi-pencil', `Editar ${u.nome}`)}${botaoIcone('excluir', u._id, 'bi-trash3', `Excluir ${u.nome}`, 'btn-excluir')}`;
    }
  }
};
