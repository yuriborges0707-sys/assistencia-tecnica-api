const periodoResumo = { de: '', ate: '' };

async function abrirResumo() {
  const carga = ++cargaAtual;
  prepararDetalhe({ titulo: 'Resumo' });
  if (!$('tela-detalhe').querySelector('#form-periodo')) {
    $('tela-detalhe').innerHTML = '<div class="quadro"><p class="bloco-vazio">Carregando indicadores...</p></div>';
  }

  try {
    const params = {
      ...(periodoResumo.de && { de: periodoResumo.de }),
      ...(periodoResumo.ate && { ate: periodoResumo.ate })
    };
    const { data } = await api.get('/dashboard/v1', { params });
    if (carga === cargaAtual) desenharResumo(data);
  } catch (erro) {
    if (carga === cargaAtual) mostrarErroDetalhe(erro, '#ordens');
  }
}

function celulaResumo(rotulo, valor, led) {
  return `<div class="canal canal-fixo aceso" ${led ? `data-led="${led}"` : ''}>
    <span class="canal-rotulo">${led ? '<span class="led"></span>' : ''}${esc(rotulo)}</span>
    <span class="leitura" aria-label="${esc(valor)}">
      <span class="leitura-fundo" aria-hidden="true">888</span>
      <span class="leitura-valor" aria-hidden="true">${Math.min(valor, 999)}</span>
    </span>
  </div>`;
}

function desenharResumo(d) {
  periodoResumo.de = d.periodo.de;
  periodoResumo.ate = d.periodo.ate;
  document.title = 'Resumo | Assistência Técnica';

  const celulas = [
    celulaResumo('Em andamento', d.ordens.emAndamento, 'EM_REPARO'),
    celulaResumo('Prontas p/ entrega', d.ordens.prontasParaEntrega, 'CONCLUIDA'),
    celulaResumo('Atrasadas', d.ordens.atrasadas, 'CANCELADA'),
    celulaResumo('Abertas no período', d.ordens.abertasNoPeriodo, 'ABERTA'),
    celulaResumo('Concluídas no período', d.ordens.concluidasNoPeriodo, 'ENTREGUE')
  ];
  $('canais').hidden = false;
  $('canais').style.setProperty('--colunas', celulas.length);
  $('canais').innerHTML = celulas.join('');

  const formas = d.financeiro.porForma.length
    ? `<ul class="lista-simples lista-bloco">${d.financeiro.porForma.map(f => `<li>
        <span>${esc(FORMAS_PAGAMENTO[f.forma] ?? f.forma)}<small>${f.quantidade} ${f.quantidade === 1 ? 'pagamento' : 'pagamentos'}</small></span>
        <span class="valor">${moeda(f.total)}</span>
      </li>`).join('')}</ul>`
    : '<p class="bloco-vazio">Nenhum pagamento no período.</p>';

  const tecnicos = d.tecnicos.length
    ? `<ul class="lista-simples lista-bloco">${d.tecnicos.map(t => `<li>
        <span>${esc(t.nome)}<small>${t.concluidas} ${t.concluidas === 1 ? 'ordem concluída' : 'ordens concluídas'}</small></span>
        <span class="valor">${moeda(t.valor)}</span>
      </li>`).join('')}</ul>`
    : '<p class="bloco-vazio">Nenhuma ordem concluída no período.</p>';

  const atrasadas = d.atrasadas.length
    ? `<ul class="lista-simples lista-bloco">${d.atrasadas.map(o => `<li>
        <span><a class="link-forte" href="#ordem/${esc(o._id)}">OS #${esc(o.ordem)} · ${esc(o.equipamento)}</a><small>${esc(o.cliente?.nome ?? '-')} · ${esc(o.tecnico?.nome ?? 'Sem técnico')}</small></span>
        <span class="text-end">${dataBR(o.previsaoEntrega)}<small>${esc(STATUS[o.status])}</small></span>
      </li>`).join('')}</ul>`
    : '<p class="bloco-vazio">Nenhuma ordem atrasada.</p>';

  const pecas = d.pecasBaixas.length
    ? `<ul class="lista-simples lista-bloco">${d.pecasBaixas.map(p => `<li>
        <span>${esc(p.nome)}<small>${esc(p.codigo ?? 'Sem código')}</small></span>
        <span class="text-end"><span class="saldo saldo-baixo">${esc(p.estoque)}</span><small>Mínimo ${esc(p.estoqueMinimo)}</small></span>
      </li>`).join('')}</ul>`
    : '<p class="bloco-vazio">Nenhuma peça abaixo do mínimo.</p>';

  $('tela-detalhe').innerHTML = `
    <form class="quadro barra-periodo" id="form-periodo" novalidate>
      <div>
        <label class="form-label" for="periodo-de">De</label>
        <input class="form-control" id="periodo-de" name="de" type="date" value="${esc(d.periodo.de)}">
      </div>
      <div>
        <label class="form-label" for="periodo-ate">Até</label>
        <input class="form-control" id="periodo-ate" name="ate" type="date" value="${esc(d.periodo.ate)}">
      </div>
      <button class="btn btn-tecla" type="submit">Aplicar</button>
    </form>
    <div class="resumo-grade">
      <section class="quadro bloco">
        <div class="bloco-topo"><h2>Financeiro</h2></div>
        <dl class="totais">
          <div class="total-final"><dt>Recebido no período</dt><dd>${moeda(d.financeiro.recebido)}</dd></div>
          <div><dt>Ticket médio</dt><dd>${moeda(d.financeiro.ticketMedio)}</dd></div>
          <div><dt>A receber (${d.financeiro.ordensComSaldo} ${d.financeiro.ordensComSaldo === 1 ? 'ordem' : 'ordens'})</dt><dd>${moeda(d.financeiro.aReceber)}</dd></div>
        </dl>
        ${formas}
      </section>
      <section class="quadro bloco">
        <div class="bloco-topo"><h2>Produção por técnico</h2></div>
        ${tecnicos}
      </section>
      <section class="quadro bloco">
        <div class="bloco-topo"><h2>Ordens atrasadas</h2></div>
        ${atrasadas}
      </section>
      <section class="quadro bloco">
        <div class="bloco-topo"><h2>Estoque baixo</h2><a class="link-bloco" href="#pecas">Ver estoque</a></div>
        ${pecas}
      </section>
    </div>`;
}

$('tela-detalhe').addEventListener('submit', evento => {
  if (evento.target.id !== 'form-periodo') return;
  evento.preventDefault();
  const form = evento.target;
  const de = $('periodo-de').value;
  const valido = validarCampos(form, {
    'periodo-de': { required: true },
    'periodo-ate': { required: true, validar: ate => (ate < de ? 'A data final deve ser depois da inicial' : '') }
  });
  if (!valido) return;
  periodoResumo.de = de;
  periodoResumo.ate = $('periodo-ate').value;
  abrirResumo();
});
