const { ErroApi } = require('../utils/erros');

const DUPLICADOS = {
  email: 'E-mail já cadastrado',
  documento: 'CPF/CNPJ já cadastrado',
  codigo: 'Código já cadastrado'
};

function rotaNaoEncontrada(req, res) {
  res.status(404).json({ erro: 'Rota não encontrada' });
}

function tratarErros(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err instanceof ErroApi) {
    return res.status(err.status).json({ erro: err.message, ...(err.campos && { campos: err.campos }) });
  }
  if (err.code === 11000) {
    const campo = Object.keys(err.keyPattern ?? {})[0];
    const erro = DUPLICADOS[campo] ?? 'Registro duplicado';
    return res.status(409).json({ erro, campos: { [campo]: erro } });
  }
  if (err.name === 'ValidationError') {
    const campos = Object.fromEntries(Object.entries(err.errors).map(([campo, e]) => [
      campo,
      e.name === 'CastError' ? 'Valor inválido' : e.message
    ]));
    return res.status(400).json({ erro: Object.values(campos)[0], campos });
  }
  if (err.name === 'CastError') return res.status(400).json({ erro: 'Identificador inválido' });
  if (err.name === 'VersionError') {
    return res.status(409).json({ erro: 'Este registro foi alterado por outra pessoa. Atualize a página.' });
  }
  if (err.type === 'entity.parse.failed') return res.status(400).json({ erro: 'JSON inválido' });
  if (err.type === 'entity.too.large') return res.status(413).json({ erro: 'Conteúdo muito grande' });

  console.error(err);
  res.status(500).json({ erro: 'Erro interno do servidor' });
}

module.exports = { rotaNaoEncontrada, tratarErros };
