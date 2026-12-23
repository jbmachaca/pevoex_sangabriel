/** [fecha, turno 0=día 1=noche, equipo, actividad, ruta, origen, destino, viajes, hm, standby min, fuente, página] */
export type Fila = [string, 0 | 1, number, number, number, number, number, number, number, number, number, number];

interface Base {
  corte: string;
  generado: string;
  equipos: [codigo: string, placa: string, prefijo: string][];
  tipos: Record<string, string>;
  actividades: string[];
  rutas: string[];
  lugares: string[];
  fuentes: string[];
  filas: Fila[];
}

export const base: Base = JSON.parse(document.getElementById('base')!.textContent!);

const ORDEN_TIPO = ['CF', 'MO', 'EX', 'ZR', 'CH', 'TC', 'TR', 'RO', 'PE', 'VQ'];
const rango = (e: number) => ORDEN_TIPO.indexOf(base.equipos[e][2]) * 1000 + Number(base.equipos[e][0].slice(3));
export const equiposEnOrden = base.equipos.map((_, i) => i).sort((a, b) => rango(a) - rango(b));
export const tiposEnOrden = ORDEN_TIPO.filter((t) => base.equipos.some((e) => e[2] === t));

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
const pad = (n: number) => String(n).padStart(2, '0');

/** Mes al que pertenece una fecha. En el mes valorizable, del 25 en adelante cuenta para el mes siguiente. */
export function mesDe(fecha: string, valorizable: boolean): string {
  let [a, m, d] = fecha.split('-').map(Number);
  if (valorizable && d >= 25 && ++m > 12) {
    m = 1;
    a++;
  }
  return `${a}-${pad(m)}`;
}
export const nombreMes = (mes: string) => {
  const [a, m] = mes.split('-').map(Number);
  return { corto: MESES[m - 1].slice(0, 3), largo: MESES[m - 1], anio: String(a) };
};
export const sumarDias = (fecha: string, n: number) => {
  const d = new Date(fecha + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export function diasDelMes(mes: string, valorizable: boolean): string[] {
  const [a, m] = mes.split('-').map(Number);
  let d = valorizable ? `${m === 1 ? a - 1 : a}-${pad(m === 1 ? 12 : m - 1)}-25` : `${mes}-01`;
  const dias: string[] = [];
  for (; mesDe(d, valorizable) === mes; d = sumarDias(d, 1)) dias.push(d);
  return dias;
}
export const diaSemana = (fecha: string) => (new Date(fecha + 'T00:00:00Z').getUTCDay() + 6) % 7;
export const ddmm = (f: string) => `${f.slice(8)}/${f.slice(5, 7)}`;
export const ddmmaaaa = (f: string) => `${ddmm(f)}/${f.slice(0, 4)}`;

export const fechasConDatos = new Set(base.filas.map((f) => f[0]));
export const primeraFecha = base.filas[0][0];

const fmtHoras = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtEntero = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
export const horas = (n: number) => fmtHoras.format(n);
export const entero = (n: number) => fmtEntero.format(n);

export interface Filtros {
  valorizable: boolean;
  meses: string[];
  dias: string[];
  turno: 0 | 1 | null;
  tipos: string[];
  equipos: number[];
  rutas: number[];
}

/** Filtra los registros. La ruta solo recorta a los volquetes: los demás equipos no tienen ruta. */
export function filtrar(f: Filtros, ignorarDias = false): Fila[] {
  const dias = new Set(f.dias);
  return base.filas.filter(
    (r) =>
      (!f.meses.length || f.meses.includes(mesDe(r[0], f.valorizable))) &&
      (ignorarDias || !dias.size || dias.has(r[0])) &&
      (f.turno === null || r[1] === f.turno) &&
      (!f.tipos.length || f.tipos.includes(base.equipos[r[2]][2])) &&
      (!f.equipos.length || f.equipos.includes(r[2])) &&
      (!f.rutas.length || base.equipos[r[2]][2] !== 'VQ' || f.rutas.includes(r[4])),
  );
}

export interface Resumen {
  equipo: number;
  hm: number;
  viajes: number[];
  registros: Fila[];
}

/** Un renglón por equipo que registró horas o viajes. */
export function resumir(filas: Fila[]): Resumen[] {
  const por = new Map<number, Resumen>();
  for (const r of filas) {
    let e = por.get(r[2]);
    if (!e) por.set(r[2], (e = { equipo: r[2], hm: 0, viajes: base.rutas.map(() => 0), registros: [] }));
    e.hm += r[8];
    if (r[4] >= 0) e.viajes[r[4]] += r[7];
    e.registros.push(r);
  }
  return equiposEnOrden.flatMap((i) => {
    const e = por.get(i);
    return e && (e.hm > 0 || e.viajes.some(Boolean)) ? [e] : [];
  });
}
export const suma = (n: number[]) => n.reduce((a, b) => a + b, 0);
