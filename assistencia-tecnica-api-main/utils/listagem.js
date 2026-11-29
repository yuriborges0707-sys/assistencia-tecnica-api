const escaparRegex = texto => texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function filtroBusca(termo, campos) {
  if (!termo) return {};
  const regex = new RegExp(escaparRegex(termo), 'i');
  return { $or: campos.map(campo => ({ [campo]: regex })) };
}

async function listar(Model, filtro, { pagina, limite }, { ordem, populate = '' } = {}) {
  const [itens, total] = await Promise.all([
    Model.find(filtro).sort(ordem).skip((pagina - 1) * limite).limit(limite).populate(populate),
    Model.countDocuments(filtro)
  ]);
  return { itens, total, paginas: Math.max(1, Math.ceil(total / limite)) };
}

function responderLista(res, { itens, total, paginas }) {
  res.set('X-Total-Count', String(total));
  res.set('X-Total-Pages', String(paginas));
  res.json(itens);
}

module.exports = { escaparRegex, filtroBusca, listar, responderLista };
