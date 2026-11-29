const DESTINO = { body: 'dados', query: 'filtros' };

function validar(esquema, origem = 'body') {
  return (req, res, next) => {
    const resultado = esquema.safeParse(req[origem] ?? {});

    if (!resultado.success) {
      const campos = {};
      for (const { path, message } of resultado.error.issues) {
        const campo = path.join('.') || 'geral';
        campos[campo] ??= message;
      }
      return res.status(400).json({ erro: Object.values(campos)[0], campos });
    }

    req[DESTINO[origem]] = Object.fromEntries(
      Object.entries(resultado.data).filter(([, valor]) => valor !== undefined)
    );
    next();
  };
}

function validarId(req, res, next, id) {
  if (!/^[a-f\d]{24}$/i.test(id)) return res.status(400).json({ erro: 'Identificador inválido' });
  next();
}

module.exports = { validar, validarId };
