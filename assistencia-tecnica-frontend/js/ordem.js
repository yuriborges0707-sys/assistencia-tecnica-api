let ordemAberta = null;

const dado = (rotulo, valor, classe = '') => `<div class="${classe}"><dt>${esc(rotulo)}</dt><dd>${valor}</dd></div>`;
const texto = valor => (valor ? esc(valor) : '<span class="apagado">Não informado</span>');

async function abrirOrdem(id) {
  const carga = ++cargaAtual;
  prepararDetalhe({ titulo: 'Carregando...', voltar: ['#ordens', 'Ordens'] });
  try {
    const { data } = await api.get(`/ordem/v1/${id}`);
    if (carga === cargaAtual) desenharOrdem(data);
  } catch (erro) {
    if (carga === cargaAtual) mostrarErroDetalhe(erro, '#ordens');
  }
}

function desenharTrilha(o) {
  const visitados = new Set([...(o.historico ?? []).map(h => h.para), o.status]);
  const posicao = ETAPAS.indexOf(o.status);
  $('trilha').hidden = false;
  $('trilha').innerHTML = ETAPAS.map((etapa, indice) => {
    const atual = etapa === o.status;
    const feito = visitados.has(etapa) || (posicao >= 0 && indice < posicao && etapa !== 'AGUARDANDO_PECA');
    return `<li class="${feito ? 'feito' : ''} ${atual ? 'atual' : ''}" data-led="${etapa}" ${atual ? 'aria-current="step"' : ''}>
      <span class="led"></span><span>${esc(STATUS[etapa])}</span>
    </li>`;
  }).join('');
  $('trilha').classList.toggle('trilha-cancelada', o.status === 'CANCELADA');
}

function desenharAcoesTopo(o) {
  const bloqueada = ['ENTREGUE', 'CANCELADA'].includes(o.status);
  const permitidas = transicoesPermitidas(o.status);
  const proxima = proximaEtapa(o.status);
  const outras = permitidas.filter(para => para !== proxima);
  const podeExcluir = ehAdmin() && ['ABERTA', 'CANCELADA'].includes(o.status) && !o.pagamentos.length;

  const itensMenu = [
    ...outras.map(para => {
      const { rotulo, icone } = acaoDaTransicao(o.status, para);
      return `<li><button class="dropdown-item ${para === 'CANCELADA' ? 'item-perigo' : ''}" type="button" data-os="status" data-status="${para}"><i class="bi ${icone}" aria-hidden="true"></i>${esc(rotulo)}</button></li>`;
    }),
    ...(podeExcluir ? ['<li><button class="dropdown-item item-perigo" type="button" data-os="excluir"><i class="bi bi-trash3" aria-hidden="true"></i>Excluir ordem</button></li>'] : [])
  ];

  const acaoProxima = proxima ? acaoDaTransicao(o.status, proxima) : null;
  $('topo-acoes').hidden = false;
  $('topo-acoes').innerHTML = `
    <button class="btn btn-chassi" type="button" data-os="imprimir"><i class="bi bi-printer" aria-hidden="true"></i>Imprimir</button>
    ${podeGerenciar() && !bloqueada ? '<button class="btn btn-chassi" type="button" data-os="editar"><i class="bi bi-pencil" aria-hidden="true"></i>Editar</button>' : ''}
    ${itensMenu.length ? `<div class="dropdown">
      <button class="btn btn-chassi dropdown-toggle" type="button" data-bs-toggle="dropdown" aria-expanded="false">Mais ações</button>
      <ul class="dropdown-menu dropdown-menu-end">${itensMenu.join('')}</ul>
    </div>` : ''}
    ${acaoProxima ? `<button class="btn btn-acao" type="button" data-os="status" data-status="${proxima}"><i class="bi ${acaoProxima.icone}" aria-hidden="true"></i>${esc(acaoProxima.rotulo)}</button>` : ''}`;
}

function blocoItens(o) {
  const linhas = o.itens.map(item => `<tr>
    <td>${esc(item.descricao)}${item.peca ? '<small class="d-block apagado">Peça do estoque</small>' : ''}</td>
    <td class="text-end">${esc(item.quantidade)}</td>
    <td class="text-end">${moeda(item.valorUnitario)}</td>
    <td class="text-end valor">${moeda(item.quantidade * item.valorUnitario)}</td>
  </tr>`).join('');

  return `<section class="quadro bloco">
    <div class="bloco-topo"><h2>Peças e serviços</h2></div>
    ${o.itens.length ? `<div class="tabela-area"><table class="table tabela-itens tabela-os align-middle mb-0">
      <thead><tr><th scope="col">Descrição</th><th scope="col" class="text-end">Qtd.</th><th scope="col" class="text-end">Unitário</th><th scope="col" class="text-end">Total</th></tr></thead>
      <tbody>${linhas}</tbody>
    </table></div>` : '<p class="bloco-vazio">Nenhuma peça ou serviço lançado.</p>'}
    <dl class="totais">
      <div><dt>Peças e serviços</dt><dd>${moeda(o.totalItens)}</dd></div>
      <div><dt>Mão de obra</dt><dd>${moeda(o.maoDeObra)}</dd></div>
      ${o.desconto ? `<div><dt>Desconto</dt><dd>- ${moeda(o.desconto)}</dd></div>` : ''}
      <div class="total-final"><dt>Total</dt><dd>${moeda(o.valor)}</dd></div>
    </dl>
  </section>`;
}

function blocoPagamentos(o) {
  const podeReceber = podeGerenciar() && o.saldo > 0 && o.status !== 'CANCELADA';
  const podeEstornar = ehAdmin() && o.status !== 'ENTREGUE';
  const linhas = o.pagamentos.map(p => `<li>
    <span>${esc(FORMAS_PAGAMENTO[p.forma] ?? p.forma)}<small>${dataHoraBR(p.data)}${p.usuarioNome ? ` · ${esc(p.usuarioNome)}` : ''}${p.observacao ? ` · ${esc(p.observacao)}` : ''}</small></span>
    <span class="pagamento-valor">${moeda(p.valor)}${podeEstornar ? `<button class="btn btn-tecla btn-icone btn-excluir nao-imprimir" type="button" data-os="estornar" data-id="${esc(p._id)}" aria-label="Estornar pagamento" title="Estornar"><i class="bi bi-arrow-counterclockwise" aria-hidden="true"></i></button>` : ''}</span>
  </li>`).join('');

  return `<section class="quadro bloco">
    <div class="bloco-topo">
      <h2>Pagamentos</h2>
      <span class="situacao situacao-${esc(o.situacaoPagamento)}">${esc(SITUACAO_PAGAMENTO[o.situacaoPagamento])}</span>
    </div>
    <dl class="totais totais-linha">
      <div><dt>Recebido</dt><dd>${moeda(o.valorPago)}</dd></div>
      <div class="total-final"><dt>Saldo</dt><dd>${moeda(o.saldo)}</dd></div>
    </dl>
    ${o.pagamentos.length ? `<ul class="lista-simples lista-bloco">${linhas}</ul>` : ''}
    ${podeReceber ? `<form class="form-pagamento nao-imprimir" id="form-pagamento" novalidate>
      <div>
        <label class="form-label" for="pagamento-valor">Valor (R$)</label>
        <input class="form-control" id="pagamento-valor" name="valor" type="number" min="0.01" max="${o.saldo}" step="0.01" value="${o.saldo}">
      </div>
      <div>
        <label class="form-label" for="pagamento-forma">Forma</label>
        <select class="form-select" id="pagamento-forma" name="forma">${Object.entries(FORMAS_PAGAMENTO).map(([v, t]) => `<option value="${v}" ${v === 'PIX' ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
      </div>
      <button class="btn btn-acao" type="submit">Registrar</button>
    </form>` : ''}
  </section>`;
}

function blocoLaudo(o) {
  const bloqueada = ['ENTREGUE', 'CANCELADA'].includes(o.status);
  if (bloqueada) {
    return `<section class="quadro bloco">
      <div class="bloco-topo"><h2>Laudo técnico</h2></div>
      <dl class="dados bloco-corpo">
        ${dado('Diagnóstico', texto(o.diagnostico), 'largo')}
        ${dado('Solução aplicada', texto(o.solucao), 'largo')}
      </dl>
    </section>`;
  }
  return `<section class="quadro bloco">
    <div class="bloco-topo"><h2>Laudo técnico</h2></div>
    <form class="bloco-corpo" id="form-laudo" novalidate>
      <div class="so-tela row g-3">
        <div class="col-md-6">
          <label class="form-label" for="laudo-diagnostico">Diagnóstico</label>
          <textarea class="form-control" id="laudo-diagnostico" name="diagnostico" rows="3" maxlength="1000">${esc(o.diagnostico)}</textarea>
        </div>
        <div class="col-md-6">
          <label class="form-label" for="laudo-solucao">Solução aplicada</label>
          <textarea class="form-control" id="laudo-solucao" name="solucao" rows="3" maxlength="1000">${esc(o.solucao)}</textarea>
        </div>
      </div>
      <dl class="dados so-impressao">
        ${dado('Diagnóstico', texto(o.diagnostico), 'largo')}
        ${dado('Solução aplicada', texto(o.solucao), 'largo')}
      </dl>
      <div class="laudo-rodape nao-imprimir"><button class="btn btn-tecla" type="submit">Salvar laudo</button></div>
    </form>
  </section>`;
}

function blocoHistorico(o) {
  const eventos = [...(o.historico ?? [])].reverse();
  const linhas = eventos.length
    ? eventos.map(h => `<li data-led="${esc(h.para)}">
        <span class="led"></span>
        <div><strong>${esc(STATUS[h.para])}</strong>
          ${h.observacao ? `<p>${esc(h.observacao)}</p>` : ''}
          <small>${dataHoraBR(h.data)}${h.usuarioNome ? ` · ${esc(h.usuarioNome)}` : ''}</small>
        </div>
      </li>`).join('')
    : `<li data-led="${esc(o.status)}"><span class="led"></span><div><strong>${esc(STATUS[o.status])}</strong><small>Aberta em ${dataHoraBR(o.createdAt)}</small></div></li>`;
  return `<section class="quadro bloco nao-imprimir">
    <div class="bloco-topo"><h2>Histórico</h2></div>
    <ol class="linha-tempo">${linhas}</ol>
  </section>`;
}

function desenharOrdem(o) {
  ordemAberta = o;
  prepararDetalhe({ titulo: `OS #${o.ordem}`, voltar: ['#ordens', 'Ordens'] });
  document.title = `OS #${o.ordem} | Assistência Técnica`;

  const prioridade = ['ALTA', 'URGENTE'].includes(o.prioridade)
    ? `<span class="status status-claro"><i class="bi bi-flag-fill" aria-hidden="true"></i>${esc(PRIORIDADES[o.prioridade])}</span>`
    : '';
  $('topo-selos').innerHTML = `${seloStatus(o.status)}${prioridade}${o.atrasada ? '<span class="status status-alerta"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i>Atrasada</span>' : ''}`;
  desenharAcoesTopo(o);
  desenharTrilha(o);

  const cancelamento = o.status === 'CANCELADA'
    ? [...o.historico].reverse().find(h => h.para === 'CANCELADA')?.observacao
    : null;

  $('tela-detalhe').innerHTML = `
    <div class="cabecalho-impressao so-impressao">
      <strong>Assistência Técnica</strong>
      <span>Ordem de serviço nº ${esc(o.ordem)} · ${esc(STATUS[o.status])} · Aberta em ${dataBR(o.createdAt)}</span>
    </div>
    ${cancelamento ? `<div class="alert alerta-erro"><strong>Motivo do cancelamento:</strong> ${esc(cancelamento)}</div>` : ''}
    <div class="ficha">
      <div class="ficha-coluna">
        <section class="quadro bloco">
          <div class="bloco-topo"><h2>Aparelho e defeito</h2></div>
          <dl class="dados bloco-corpo">
            ${dado('Equipamento', esc(o.equipamento))}
            ${dado('Marca e modelo', [o.marca, o.modelo].filter(Boolean).map(esc).join(' ') || '<span class="apagado">Não informado</span>')}
            ${dado('Número de série', texto(o.numeroSerie))}
            ${dado('Acessórios', texto(o.acessorios))}
            ${dado('Estado do aparelho', texto(o.condicao), 'largo')}
            ${dado('Defeito', `<strong>${esc(o.defeito)}</strong>`, 'largo')}
            ${dado('Relato do cliente', texto(o.motivo), 'largo')}
            ${o.observacoes ? dado('Observações', esc(o.observacoes), 'largo') : ''}
          </dl>
        </section>
        ${blocoLaudo(o)}
        ${blocoItens(o)}
        ${blocoPagamentos(o)}
      </div>
      <aside class="ficha-coluna">
        <section class="quadro bloco">
          <div class="bloco-topo">
            <h2>Cliente</h2>
            ${podeGerenciar() && o.cliente ? `<a class="link-bloco nao-imprimir" href="#cliente/${esc(o.cliente._id)}">Ver ficha</a>` : ''}
          </div>
          <dl class="dados dados-coluna bloco-corpo">
            ${dado('Nome', `<strong>${ouTraco(o.cliente?.nome)}</strong>`)}
            ${dado('Telefone', ouTraco(o.cliente?.telefone))}
            ${o.cliente?.email ? dado('E-mail', esc(o.cliente.email)) : ''}
            ${o.cliente?.documento ? dado('CPF/CNPJ', esc(mascaraDocumento(o.cliente.documento))) : ''}
            ${o.cliente?.endereco ? dado('Endereço', esc(o.cliente.endereco)) : ''}
          </dl>
        </section>
        <section class="quadro bloco">
          <div class="bloco-topo"><h2>Atendimento</h2></div>
          <dl class="dados bloco-corpo">
            ${dado('Técnico', o.tecnico?.nome ? esc(o.tecnico.nome) : '<span class="apagado">Sem técnico</span>', 'largo')}
            ${dado('Prioridade', esc(PRIORIDADES[o.prioridade] ?? 'Normal'))}
            ${dado('Entrada', dataBR(o.createdAt))}
            ${dado('Previsão', dataBR(o.previsaoEntrega))}
            ${dado('Conclusão', dataBR(o.dataConclusao))}
            ${dado('Entrega', dataBR(o.dataEntrega))}
            ${dado('Garantia', o.garantiaAte ? `Até ${dataBR(o.garantiaAte)}` : `${esc(o.garantiaDias ?? 90)} dias`)}
          </dl>
        </section>
        ${blocoHistorico(o)}
      </aside>
    </div>
    <div class="assinaturas so-impressao">
      <div>Assinatura do cliente</div>
      <div>Assinatura da assistência</div>
    </div>`;
}

$('topo-acoes').addEventListener('click', evento => {
  const botao = evento.target.closest('[data-os]');
  if (!botao || !ordemAberta) return;
  const o = ordemAberta;

  if (botao.dataset.os === 'imprimir') window.print();
  if (botao.dataset.os === 'editar') abrirFormularioOrdem(o);
  if (botao.dataset.os === 'status') pedirMudancaStatus(o, botao.dataset.status, desenharOrdem);
  if (botao.dataset.os === 'excluir') {
    confirmar({
      titulo: `Excluir OS #${o.ordem}`,
      texto: 'As peças lançadas voltam ao estoque. Esta ação não pode ser desfeita.',
      rotulo: 'Excluir',
      perigo: true
    }, async () => {
      await api.delete(`/ordem/v1/${o._id}`);
      avisar(`OS #${o.ordem} excluída.`);
      location.hash = '#ordens';
    });
  }
});

$('tela-detalhe').addEventListener('click', evento => {
  const botao = evento.target.closest('[data-os="estornar"]');
  if (!botao || !ordemAberta) return;
  const o = ordemAberta;
  const pagamento = o.pagamentos.find(p => p._id === botao.dataset.id);
  confirmar({
    titulo: 'Estornar pagamento',
    texto: `Estornar ${moeda(pagamento.valor)} da OS #${o.ordem}?`,
    rotulo: 'Estornar',
    perigo: true
  }, async () => {
    const { data } = await api.delete(`/ordem/v1/${o._id}/pagamentos/${pagamento._id}`);
    avisar('Pagamento estornado.');
    desenharOrdem(data);
  });
});

$('tela-detalhe').addEventListener('input', evento => {
  if (evento.target.closest('#form-pagamento, #form-laudo')) limparErro(evento.target);
});

$('tela-detalhe').addEventListener('submit', async evento => {
  const form = evento.target;
  if (!ordemAberta || !['form-pagamento', 'form-laudo'].includes(form.id)) return;
  evento.preventDefault();
  const o = ordemAberta;
  const botao = form.querySelector('[type="submit"]');

  if (form.id === 'form-pagamento' && !validarCampos(form, {
    'pagamento-valor': { required: true, tipo: 'number', min: 0.01, max: o.saldo }
  })) return;

  botao.disabled = true;
  try {
    if (form.id === 'form-pagamento') {
      const { data } = await api.post(`/ordem/v1/${o._id}/pagamentos`, {
        valor: Number($('pagamento-valor').value),
        forma: $('pagamento-forma').value
      });
      avisar('Pagamento registrado.');
      desenharOrdem(data);
    } else {
      const { data } = await api.patch(`/ordem/v1/${o._id}/laudo`, {
        diagnostico: $('laudo-diagnostico').value,
        solucao: $('laudo-solucao').value
      });
      avisar('Laudo salvo.');
      desenharOrdem(data);
    }
  } catch (erro) {
    if (!aplicarErrosApi(form, erro)) avisar(mensagemErro(erro), 'erro');
    botao.disabled = false;
  }
});
