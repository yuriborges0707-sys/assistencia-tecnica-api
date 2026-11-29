const { z } = require('zod');
const { dataValida } = require('../utils/datas');
const { soDigitos, documentoValido, telefoneValido, formatarTelefone } = require('../utils/documento');

const maiuscula = texto => texto[0].toUpperCase() + texto.slice(1);
const vazioViraNull = valor => (typeof valor === 'string' && valor.trim() === '' ? null : valor);

const opcional = esquema => z.preprocess(vazioViraNull, esquema.nullable()).optional();

const texto = (rotulo, max = 120) => z
  .string({ error: `Informe ${rotulo}` })
  .trim()
  .min(1, `Informe ${rotulo}`)
  .max(max, `${maiuscula(rotulo)} pode ter no máximo ${max} caracteres`);

const email = z
  .string({ error: 'Informe o e-mail' })
  .trim()
  .toLowerCase()
  .min(1, 'Informe o e-mail')
  .max(160, 'E-mail muito longo')
  .pipe(z.email('E-mail inválido'));

const senha = z
  .string({ error: 'Informe a senha' })
  .min(6, 'A senha deve ter pelo menos 6 caracteres')
  .max(72, 'A senha pode ter no máximo 72 caracteres');

const telefone = z
  .string({ error: 'Informe o telefone' })
  .trim()
  .min(1, 'Informe o telefone')
  .refine(telefoneValido, 'Telefone inválido. Informe DDD e número')
  .transform(formatarTelefone);

const documento = z
  .string({ error: 'CPF/CNPJ inválido' })
  .trim()
  .refine(documentoValido, 'CPF/CNPJ inválido')
  .transform(soDigitos);

const id = rotulo => z
  .string({ error: `Selecione ${rotulo}` })
  .regex(/^[a-f\d]{24}$/i, `Selecione ${rotulo}`);

const dinheiro = (rotulo = 'O valor') => z
  .number({ error: `${rotulo} deve ser um número` })
  .min(0, `${rotulo} não pode ser negativo`)
  .max(9999999.99, `${rotulo} é muito alto`)
  .transform(valor => Math.round(valor * 100) / 100);

const inteiro = (rotulo, min, max) => z
  .number({ error: `${rotulo} deve ser um número` })
  .int(`${rotulo} deve ser um número inteiro`)
  .min(min, `${rotulo} deve ser no mínimo ${min}`)
  .max(max, `${rotulo} deve ser no máximo ${max}`);

const dataTexto = z
  .string({ error: 'Data inválida' })
  .refine(dataValida, 'Data inválida. Use o formato AAAA-MM-DD');

const data = dataTexto.transform(valor => new Date(`${valor}T12:00:00.000Z`));

const booleanoQuery = z
  .enum(['true', 'false'], { error: 'Use true ou false' })
  .transform(valor => valor === 'true');

const paginacao = {
  pagina: z.coerce.number({ error: 'Página inválida' }).int('Página inválida').min(1, 'Página inválida').default(1),
  limite: z.coerce.number({ error: 'Limite inválido' }).int('Limite inválido').min(1, 'Limite mínimo é 1').max(100, 'Limite máximo é 100').default(20),
  busca: z.string({ error: 'Busca inválida' }).trim().max(100, 'Busca muito longa').optional()
};

module.exports = {
  z, opcional, texto, email, senha, telefone, documento, id, dinheiro, inteiro, data, dataTexto, booleanoQuery, paginacao
};
