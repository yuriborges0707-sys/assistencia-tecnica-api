class ErroApi extends Error {
  constructor(status, mensagem, campos) {
    super(mensagem);
    this.status = status;
    this.campos = campos;
  }
}

const naoEncontrado = () => new ErroApi(404, 'Registro não encontrado');

module.exports = { ErroApi, naoEncontrado };
