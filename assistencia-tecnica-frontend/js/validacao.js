const soDigitos = valor => String(valor ?? '').replace(/\D/g, '');
const emailValido = valor => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(valor);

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

function mascaraTelefone(valor) {
  const digitos = digitosTelefone(valor).slice(0, 11);
  if (!digitos) return '';
  if (digitos.length <= 2) return `(${digitos}`;
  const meio = digitos.length === 11 ? 7 : 6;
  if (digitos.length <= meio) return `(${digitos.slice(0, 2)}) ${digitos.slice(2)}`;
  return `(${digitos.slice(0, 2)}) ${digitos.slice(2, meio)}-${digitos.slice(meio)}`;
}

function mascaraDocumento(valor) {
  const digitos = soDigitos(valor).slice(0, 14);
  if (digitos.length <= 11) {
    return digitos
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  }
  return digitos
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2');
}

const MASCARAS = { telefone: mascaraTelefone, documento: mascaraDocumento };

function erroDoCampo(regra, valorBruto) {
  const valor = String(valorBruto ?? '').trim();

  if (!valor) return regra.required ? 'Campo obrigatório' : '';
  if (regra.tipo === 'email' && !emailValido(valor)) return 'E-mail inválido';
  if (regra.mascara === 'telefone' && !telefoneValido(valor)) return 'Telefone inválido. Informe DDD e número';
  if (regra.mascara === 'documento' && !cpfValido(valor) && !cnpjValido(valor)) return 'CPF ou CNPJ inválido';

  if (regra.tipo === 'number') {
    const numero = Number(valor);
    if (Number.isNaN(numero)) return 'Informe um número';
    if (regra.inteiro && !Number.isInteger(numero)) return 'Informe um número inteiro';
    if (regra.min !== undefined && numero < regra.min) return `O mínimo é ${regra.min}`;
    if (regra.max !== undefined && numero > regra.max) return `O máximo é ${regra.max}`;
  }

  if (regra.minimo && valor.length < regra.minimo) return `Use pelo menos ${regra.minimo} caracteres`;
  if (regra.maximo && valor.length > regra.maximo) return `Use no máximo ${regra.maximo} caracteres`;
  return regra.validar?.(valor) || '';
}

function marcarErro(campo, mensagem) {
  campo.classList.add('is-invalid');
  campo.setAttribute('aria-invalid', 'true');
  let aviso = campo.parentElement.querySelector(':scope > .invalid-feedback');
  if (!aviso) {
    aviso = document.createElement('div');
    aviso.className = 'invalid-feedback';
    campo.insertAdjacentElement('afterend', aviso);
  }
  aviso.textContent = mensagem;
}

function limparErro(campo) {
  campo.classList.remove('is-invalid');
  campo.removeAttribute('aria-invalid');
}

function limparErros(form) {
  form.querySelectorAll('.is-invalid').forEach(limparErro);
}

function aplicarErrosApi(form, erro) {
  let primeiro = null;
  for (const [nome, mensagem] of Object.entries(errosDeCampo(erro))) {
    const campo = form.querySelector(`[name="${CSS.escape(nome)}"]`);
    if (!campo) continue;
    marcarErro(campo, mensagem);
    primeiro ??= campo;
  }
  primeiro?.focus();
  return !!primeiro;
}

function validarCampos(form, regras) {
  limparErros(form);
  let primeiro = null;
  for (const [id, regra] of Object.entries(regras)) {
    const campo = document.getElementById(id);
    const mensagem = erroDoCampo(regra, campo.value);
    if (mensagem) {
      marcarErro(campo, mensagem);
      primeiro ??= campo;
    }
  }
  primeiro?.focus();
  return !primeiro;
}
