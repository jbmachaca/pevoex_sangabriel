import { useEffect, useState } from 'react';
import { base, fechasConDatos, mesDe, type Filtros } from './datos';

export const inicial = (): Filtros => ({ valorizable: true, meses: [mesDe(base.corte, true)], dias: [], turno: null, tipos: [], equipos: [], rutas: [] });

const lista = (v: string | null) => (v ? v.split('.') : []);

/** Los filtros viven en la dirección, así una vista se comparte copiando el enlace. */
function leer(): Filtros {
  const h = new URLSearchParams(location.hash.slice(1));
  if (![...h.keys()].length) return inicial();
  const codigos = base.equipos.map((e) => e[0]);
  return {
    valorizable: h.get('periodo') !== 'calendario',
    meses: lista(h.get('mes')).filter((m) => /^\d{4}-\d{2}$/.test(m)),
    dias: lista(h.get('dia')).filter((d) => fechasConDatos.has(d)),
    turno: h.get('turno') === 'dia' ? 0 : h.get('turno') === 'noche' ? 1 : null,
    tipos: lista(h.get('tipo')).filter((t) => t in base.tipos),
    equipos: lista(h.get('equipo')).map((c) => codigos.indexOf(c)).filter((i) => i >= 0),
    rutas: lista(h.get('ruta')).map(Number).filter((i) => base.rutas[i]),
  };
}

function escribir(f: Filtros): string {
  const h = new URLSearchParams({ periodo: f.valorizable ? 'valorizable' : 'calendario' });
  if (f.meses.length) h.set('mes', f.meses.join('.'));
  if (f.dias.length) h.set('dia', f.dias.join('.'));
  if (f.turno !== null) h.set('turno', f.turno ? 'noche' : 'dia');
  if (f.tipos.length) h.set('tipo', f.tipos.join('.'));
  if (f.equipos.length) h.set('equipo', f.equipos.map((i) => base.equipos[i][0]).join('.'));
  if (f.rutas.length) h.set('ruta', f.rutas.join('.'));
  return '#' + h;
}

export function useFiltros() {
  const [f, setF] = useState(leer);
  useEffect(() => history.replaceState(null, '', escribir(f)), [f]);
  useEffect(() => {
    const alCambiar = () => setF(leer());
    addEventListener('hashchange', alCambiar);
    return () => removeEventListener('hashchange', alCambiar);
  }, []);
  return [f, (cambio: Partial<Filtros>) => setF((a) => ({ ...a, ...cambio }))] as const;
}

export const alternar = <T,>(l: T[], v: T) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]);
