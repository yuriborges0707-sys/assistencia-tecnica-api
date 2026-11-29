const FUSO = '-03:00';
const TRES_HORAS = 3 * 60 * 60 * 1000;

const hojeISO = () => new Date(Date.now() - TRES_HORAS).toISOString().slice(0, 10);
const inicioDoMesISO = () => `${hojeISO().slice(0, 7)}-01`;
const inicioDoDia = data => new Date(`${data}T00:00:00.000${FUSO}`);
const fimDoDia = data => new Date(`${data}T23:59:59.999${FUSO}`);

function dataValida(texto) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const data = new Date(`${texto}T12:00:00.000Z`);
  return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === texto;
}

module.exports = { hojeISO, inicioDoMesISO, inicioDoDia, fimDoDia, dataValida };
