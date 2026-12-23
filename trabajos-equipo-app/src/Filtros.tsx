import { useRef, type MouseEvent } from 'react';
import { base, ddmm, ddmmaaaa, diaSemana, diasDelMes, equiposEnOrden, fechasConDatos, mesDe, nombreMes, primeraFecha, tiposEnOrden, type Filtros } from './datos';
import { alternar } from './estado';

interface Props {
  f: Filtros;
  cambiar: (c: Partial<Filtros>) => void;
}

const fechas = [...fechasConDatos].sort();
export const fechasEn = (f: Filtros) => fechas.filter((d) => !f.meses.length || f.meses.includes(mesDe(d, f.valorizable)));

function Meses({ f, cambiar }: Props) {
  const meses = [...new Set(fechas.map((d) => mesDe(d, f.valorizable)))];
  const elegir = (meses: string[]) => cambiar({ meses, dias: [] });
  return (
    <fieldset>
      <legend>Meses</legend>
      <div className="segmento">
        {[true, false].map((v) => (
          <button key={String(v)} aria-pressed={f.valorizable === v} onClick={() => f.valorizable !== v && cambiar({ valorizable: v, dias: [] })}>
            {v ? 'Valorizable' : 'Calendario'}
          </button>
        ))}
      </div>
      <p className="ayuda">{f.valorizable ? 'Del 25 al 24 del mes siguiente.' : 'Del primer al último día del mes.'}</p>
      <div className="opciones tres">
        {meses.map((m) => (
          <button key={m} aria-pressed={f.meses.includes(m)} aria-label={`${nombreMes(m).largo} ${nombreMes(m).anio}`} onClick={() => elegir(alternar(f.meses, m).sort())}>
            {nombreMes(m).corto} {nombreMes(m).anio.slice(2)}
          </button>
        ))}
        <button aria-pressed={!f.meses.length} onClick={() => elegir([])}>
          Todos
        </button>
      </div>
    </fieldset>
  );
}

function Dias({ f, cambiar }: Props) {
  const ultimo = useRef<string | null>(null);
  const visibles = fechasEn(f);
  const meses = [...new Set(visibles.map((d) => mesDe(d, f.valorizable)))].reverse();
  const elegir = (d: string, e: MouseEvent) => {
    const desde = ultimo.current;
    ultimo.current = d;
    if (e.shiftKey && desde) {
      const [a, b] = [desde, d].sort();
      cambiar({ dias: visibles.filter((x) => x >= a && x <= b) });
    } else cambiar({ dias: alternar(f.dias, d).sort() });
  };
  const desde = f.dias[0] ?? '';
  const hasta = f.dias.at(-1) ?? '';
  const rango = (a: string, b: string) => {
    if (!a && !b) return cambiar({ dias: [] });
    const [x, y] = [a || b, b || a].sort();
    cambiar({ dias: fechas.filter((d) => d >= x && d <= y), meses: f.meses.length ? [...new Set(fechas.filter((d) => d >= x && d <= y).map((d) => mesDe(d, f.valorizable)))] : [] });
  };
  return (
    <fieldset>
      <legend>Días</legend>
      <div className="rango">
        <label>
          Desde
          <input type="date" min={primeraFecha} max={base.corte} value={desde} onChange={(e) => rango(e.target.value, hasta)} />
        </label>
        <label>
          Hasta
          <input type="date" min={primeraFecha} max={base.corte} value={hasta} onChange={(e) => rango(desde, e.target.value)} />
        </label>
      </div>
      <div className="calendarios">
        {meses.map((m) => {
          const dias = diasDelMes(m, f.valorizable);
          return (
            <div key={m} className="calendario" role="group" aria-label={`Días de ${nombreMes(m).largo}`}>
              <h3>
                {nombreMes(m).largo} {nombreMes(m).anio}
              </h3>
              {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x, i) => (
                <span key={i} aria-hidden="true">
                  {x}
                </span>
              ))}
              {dias.map((d, i) => (
                <button
                  key={d}
                  style={i ? undefined : { gridColumnStart: diaSemana(d) + 1 }}
                  disabled={!fechasConDatos.has(d)}
                  aria-pressed={f.dias.includes(d)}
                  aria-label={ddmmaaaa(d)}
                  title={ddmm(d)}
                  onClick={(e) => elegir(d, e)}
                >
                  {Number(d.slice(8))}
                </button>
              ))}
            </div>
          );
        })}
      </div>
      <p className="ayuda">Toca uno o varios días. Con Shift eliges un rango.</p>
      {f.dias.length > 0 && (
        <button className="enlace" onClick={() => cambiar({ dias: [] })}>
          Ver todos los días
        </button>
      )}
    </fieldset>
  );
}

export function PanelFiltros({ f, cambiar }: Props) {
  const equipos = equiposEnOrden.filter((i) => !f.tipos.length || f.tipos.includes(base.equipos[i][2]));
  return (
    <>
      <Meses f={f} cambiar={cambiar} />
      <Dias f={f} cambiar={cambiar} />
      <fieldset>
        <legend>Turno</legend>
        <div className="segmento">
          {([null, 0, 1] as const).map((t) => (
            <button key={String(t)} aria-pressed={f.turno === t} onClick={() => cambiar({ turno: t })}>
              {t === null ? 'Ambos' : t ? 'Noche' : 'Día'}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Tipo de equipo</legend>
        <div className="opciones dos">
          {tiposEnOrden.map((t) => (
            <button key={t} aria-pressed={f.tipos.includes(t)} onClick={() => cambiar({ tipos: alternar(f.tipos, t), equipos: [] })}>
              {base.tipos[t]}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Equipo</legend>
        <div className="opciones tres">
          {equipos.map((i) => (
            <button key={i} aria-pressed={f.equipos.includes(i)} onClick={() => cambiar({ equipos: alternar(f.equipos, i) })}>
              {base.equipos[i][0]}
            </button>
          ))}
        </div>
      </fieldset>
    </>
  );
}
