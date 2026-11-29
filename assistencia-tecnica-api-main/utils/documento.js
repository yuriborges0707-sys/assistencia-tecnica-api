const soDigitos = valor => String(valor ?? '').replace(/\D/g, '');

function cpfValido(valor) {
  const cpf = soDigitos(valor);
  if (cpf.length !== 11 || /^(\d)\1+$/.test(cpf)) return false;

  const digito = tamanho => {
    let soma = 0;
    for (let i = 0; i < tamanho; i++) soma += Number(cpf[i]) * (tamanho + 1 - i);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };

  return digito(9) === Number(cpf[9]) && digito(10) === Number(cpf[10]);
}

function cnpjValido(valor) {
  const cnpj = soDigitos(valor);
  if (cnpj.length !== 14 || /^(\d)\1+$/.test(cnpj)) return false;

  const digito = tamanho => {
    let peso = tamanho - 7;
    let soma = 0;
    for (let i = 0; i < tamanho; i++) {
      soma += Number(cnpj[i]) * peso;
      peso = peso === 2 ? 9 : peso - 1;
    }
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };

  return digito(12) === Number(cnpj[12]) && digito(13) === Number(cnpj[13]);
}

const documentoValido = valor => cpfValido(valor) || cnpjValido(valor);

function digitosTelefone(valor) {
  const digitos = soDigitos(valor);
  return digitos.length > 11 && digitos.startsWith('55') ? digitos.slice(2) : digitos;
}

function telefoneValido(valor) {
  const digitos = digitosTelefone(valor);
  if (digitos.length !== 10 && digitos.length !== 11) return false;
  if (Number(digitos.slice(0, 2)) < 11) return false;
  return digitos.length === 10 || digitos[2] === '9';
}

function formatarTelefone(valor) {
  const digitos = digitosTelefone(valor);
  const meio = digitos.length === 11 ? 7 : 6;
  return `(${digitos.slice(0, 2)}) ${digitos.slice(2, meio)}-${digitos.slice(meio)}`;
}

module.exports = { soDigitos, cpfValido, cnpjValido, documentoValido, telefoneValido, formatarTelefone };
