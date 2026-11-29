async function abrirFichaCliente(id) {
  const carga = ++cargaAtual;
  prepararDetalhe({ titulo: 'Carregando...', voltar: ['#clientes', 'Clientes'] });

  try {
    const [cliente, ordens] = await Promise.all([
      api.get(`/cliente/v1/${id}`),
      api.get(`/cliente/v1/${id}/ordens`)
    ]);
    if (carga === cargaAtual) desenharFichaCliente(cliente.data, ordens.data);
  } catch (erro) {
    if (carga === cargaAtual) mostrarErroDetalhe(erro, '#clientes');
  }
}

function desenharFichaCliente(c, ordens) {
  prepararDetalhe({ titulo: c.nome, voltar: ['#clientes', 'Clientes'] });
  document.title = `${c.nome} | Assistência Técnica`;

  const emAberto = ordens.filter(o => EM_ANDAMENTO.includes(o.status)).length;
  const saldo = ordens.filter(o => o.status !== 'CANCELADA').reduce((soma, o) => soma + (o.saldo ?? 0), 0);

  const linhas = ordens.map(o => `<tr>
    <td><a class="num-ordem" href="#ordem/${esc(o._id)}">#${esc(o.ordem)}</a></td>
    <td>${dupla([o.equipamento, o.marca, o.modelo].filter(Boolean).join(' '), o.defeito)}</td>
    <td>${esc(o.tecnico?.nome ?? '-')}</td>
    <td>${seloStatus(o.status)}</td>
    <td>${dataBR(o.createdAt)}</td>
    <td class="text-end valor">${o.valor ? moeda(o.valor) : '-'}</td>
  </tr>`).join('');

  $('tela-detalhe').innerHTML = `<div class="ficha">
    <div class="ficha-coluna">
      <section class="quadro bloco">
        <div class="bloco-topo"><h2>Ordens de serviço</h2><span class="apagado">${ordens.length} no total</span></div>
        ${ordens.length ? `<div class="tabela-area"><table class="table tabela-itens align-middle mb-0">
          <thead><tr><th scope="col">Ordem</th><th scope="col">Aparelho</th><th scope="col">Técnico</th><th scope="col">Status</th><th scope="col">Entrada</th><th scope="col" class="text-end">Valor</th></tr></thead>
          <tbody>${linhas}</tbody>
        </table></div>` : '<p class="bloco-vazio">Este cliente ainda não tem ordens de serviço.</p>'}
      </section>
    </div>
    <aside class="ficha-coluna">
      <section class="quadro bloco">
        <div class="bloco-topo"><h2>Dados do cliente</h2></div>
        <dl class="dados dados-coluna bloco-corpo">
          ${dado('Telefone', ouTraco(c.telefone))}
          ${dado('E-mail', ouTraco(c.email))}
          ${dado('CPF/CNPJ', c.documento ? esc(mascaraDocumento(c.documento)) : '-')}
          ${dado('Endereço', ouTraco(c.endereco))}
          ${c.observacoes ? dado('Observações', esc(c.observacoes)) : ''}
          ${dado('Cliente desde', dataBR(c.createdAt))}
        </dl>
      </section>
      <section class="quadro bloco">
        <div class="bloco-topo"><h2>Situação</h2></div>
        <dl class="totais">
          <div><dt>Ordens em andamento</dt><dd>${emAberto}</dd></div>
          <div class="total-final"><dt>Saldo a receber</dt><dd>${moeda(saldo)}</dd></div>
        </dl>
      </section>
    </aside>
  </div>`;

  $('topo-acoes').hidden = false;
  $('topo-acoes').innerHTML = `
    <button class="btn btn-chassi" type="button" id="ficha-editar"><i class="bi bi-pencil" aria-hidden="true"></i>Editar</button>
    <button class="btn btn-acao" type="button" id="ficha-nova-ordem"><i class="bi bi-plus-lg" aria-hidden="true"></i>Nova ordem</button>`;

  $('ficha-editar').addEventListener('click', () => abrirFormularioRecurso(RECURSOS.clientes, c));
  $('ficha-nova-ordem').addEventListener('click', async () => {
    await abrirFormularioOrdem();
    const seletor = $('campo-cliente');
    if (seletor) seletor.value = c._id;
  });
}
