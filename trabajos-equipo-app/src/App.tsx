import { useDeferredValue, useMemo, useState } from 'react';
import { base, ddmmaaaa, entero, filtrar, horas, mesDe, nombreMes, resumir, suma, type Filtros, type Resumen } from './datos';
import { alternar, inicial, useFiltros } from './estado';
import { descargar } from './excel';
import { fechasEn, PanelFiltros } from './Filtros';
import { GraficoDiario } from './GraficoDiario';
import logo from './img/logo.webp';
import { Tabla } from './Tabla';

const alcance = (f: Filtros, fechas: string[]) => {
  const partes = [fechas.length ? (fechas.length === 1 ? ddmmaaaa(fechas[0]) : `${ddmmaaaa(fechas[0])} al ${ddmmaaaa(fechas.at(-1)!)}`) : 'Sin registros'];
  if (f.meses.length) partes.push(`Mes ${f.valorizable ? 'valorizable' : 'calendario'}: ${f.meses.map((m) => `${nombreMes(m).largo} ${nombreMes(m).anio}`).join(', ')}`);
  if (f.turno !== null) partes.push(`Turno ${f.turno ? 'noche' : 'día'}`);
  if (f.tipos.length) partes.push(f.tipos.map((t) => base.tipos[t]).join(', '));
  if (f.equipos.length) partes.push(f.equipos.map((i) => base.equipos[i][0]).join(', '));
  if (f.rutas.length) partes.push(`Volquetes en ${f.rutas.map((i) => base.rutas[i]).join(', ')}`);
  return partes.join('. ');
};

function Rutas({ f, resumen, cambiar }: { f: Filtros; resumen: Resumen[]; cambiar: (c: Partial<Filtros>) => void }) {
  const totales = base.rutas.map((_, i) => suma(resumen.map((e) => e.viajes[i])));
  const max = Math.max(1, ...totales);
  return (
    <section className="panel" aria-labelledby="t-rutas">
      <div className="panel-cab">
        <h2 id="t-rutas">Viajes por ruta</h2>
        {f.rutas.length > 0 && (
          <button className="enlace" onClick={() => cambiar({ rutas: [] })}>
            Ver todas
          </button>
        )}
      </div>
      <div className="rutas">
        {base.rutas.map((r, i) => (
          <button key={r} aria-pressed={f.rutas.includes(i)} className={f.rutas.length && !f.rutas.includes(i) ? 'fuera' : ''} onClick={() => cambiar({ rutas: alternar(f.rutas, i) })}>
            <span>{r}</span>
            <span className="pista">
              <i style={{ width: `${(totales[i] / max) * 100}%` }} />
            </span>
            <b>{entero(totales[i])}</b>
          </button>
        ))}
      </div>
      <p className="ayuda">
        {f.rutas.length ? 'Las horas de los volquetes cuentan solo los tramos de las rutas elegidas.' : 'Toca una ruta para ver solo sus viajes y las horas de volquete en ese tramo.'}
      </p>
    </section>
  );
}

function Nota({ resumen }: { resumen: Resumen[] }) {
  const standby = resumen
    .map((e) => ({ codigo: base.equipos[e.equipo][0], h: suma(e.registros.map((r) => r[9])) / 60 }))
    .filter((e) => e.h > 0)
    .sort((a, b) => b.h - a.h);
  const largos = resumen.flatMap((e) => {
    const turnos = new Map<string, number>();
    for (const r of e.registros) turnos.set(`${r[0]}|${r[1]}`, (turnos.get(`${r[0]}|${r[1]}`) ?? 0) + r[8]);
    return [...turnos].filter(([, h]) => h > 12.05).map(([k, h]) => ({ h, texto: `${base.equipos[e.equipo][0]} el ${ddmmaaaa(k.slice(0, 10))} (${horas(h)} h)` }));
  }).sort((a, b) => b.h - a.h);
  if (!standby.length && !largos.length) return null;
  const resto = standby.length - 5;
  return (
    <aside className="nota">
      <h2>Nota</h2>
      <div>
        {standby.length > 0 && (
          <p>
            Los partes anotan {horas(suma(standby.map((e) => e.h)))} horas-equipo de standby con hora de inicio y fin: {standby.slice(0, 5).map((e) => `${e.codigo.replace('-', '\u2011')}\u00a0${horas(e.h)}\u00a0h`).join(', ')}
            {resto > 0 && ` y ${resto} equipo${resto > 1 ? 's' : ''} más`}.
          </p>
        )}
        {largos.length > 0 && (
          <p>
            Revisar horómetro, más de 12 h en un turno: {largos.slice(0, 5).map((l) => l.texto).join(', ')}
            {largos.length > 5 && ` y ${largos.length - 5} turnos más`}.
          </p>
        )}
      </div>
    </aside>
  );
}

export function App() {
  const [f, cambiar] = useFiltros();
  const [panel, setPanel] = useState(false);
  const diferido = useDeferredValue(f);
  const { filas, resumen, delPeriodo, fechas, partes } = useMemo(() => {
    const filas = filtrar(diferido);
    return {
      filas,
      resumen: resumir(filas),
      delPeriodo: filtrar(diferido, true),
      fechas: [...new Set(filas.map((r) => r[0]))],
      partes: new Set(filas.filter((r) => r[10] >= 0).map((r) => `${r[10]}|${r[11]}`)).size,
    };
  }, [diferido]);
  const visibles = fechasEn(diferido);

  const todas = fechasEn({ ...f, meses: [] });
  const unDia = f.dias.length === 1 ? todas.indexOf(f.dias[0]) : -1;
  const irA = (d: string) => cambiar({ dias: [d], meses: f.meses.length ? [mesDe(d, f.valorizable)] : [] });
  const anterior = unDia < 0 ? visibles.at(-1) : todas[unDia - 1];
  const siguiente = unDia < 0 ? undefined : todas[unDia + 1];
  const activos = f.dias.length + f.tipos.length + f.equipos.length + f.rutas.length + (f.turno === null ? 0 : 1);
  const completa = filas.length === base.filas.length;
  const viajes = suma(resumen.map((e) => suma(e.viajes)));

  return (
    <>
      <header className="cabecera">
        <div className="franja">
          <img src={logo} alt="Pevoex Contratistas" width="139" height="32" />
          <h1>Reporte de trabajos por equipo</h1>
          <span className="cortes" aria-hidden="true" />
        </div>
        <div className="cinta">
          <strong>{fechas.length ? (fechas.length === 1 ? ddmmaaaa(fechas[0]) : `${ddmmaaaa(fechas[0])} al ${ddmmaaaa(fechas.at(-1)!)}`) : 'Sin registros'}</strong>
          <span>Fuente: HORAS EQUIPOS, datos al {ddmmaaaa(base.corte)}</span>
          <span>{partes ? `${entero(partes)} páginas de partes citadas` : 'Sin páginas de partes citadas'}</span>
        </div>
      </header>

      <div className="cuerpo">
        <div className={panel ? 'filtros abierto' : 'filtros'}>
          <div className="filtros-cab">
            <button className="mostrar" aria-expanded={panel} aria-controls="panel-filtros" onClick={() => setPanel(!panel)}>
              {panel ? 'Ocultar filtros' : `Filtros${activos ? ` (${activos})` : ''}`}
            </button>
            <button className="enlace" onClick={() => cambiar(inicial())}>
              Restablecer
            </button>
          </div>
          <div id="panel-filtros" className="filtros-lista">
            <PanelFiltros f={f} cambiar={cambiar} />
          </div>
        </div>

        <main>
          <div className="barra">
            <div className="paso">
              <button disabled={!anterior} onClick={() => irA(anterior!)}>
                {unDia < 0 ? 'Ver último día' : 'Día anterior'}
              </button>
              {unDia >= 0 && (
                <button disabled={!siguiente} onClick={() => irA(siguiente!)}>
                  Día siguiente
                </button>
              )}
            </div>
            <div className="descargas">
              {!completa && filas.length > 0 && (
                <button className="secundario" onClick={() => descargar(filas, alcance(diferido, fechas), `Trabajos_por_equipo_${fechas[0]}${fechas.length > 1 ? `_a_${fechas.at(-1)}` : ''}.xlsx`)}>
                  Descargar lo filtrado
                </button>
              )}
              <button className="principal" onClick={() => descargar(base.filas, `Base completa. Datos al ${ddmmaaaa(base.corte)}`, `Base_trabajos_por_equipo_${base.corte}.xlsx`)}>
                Descargar base en Excel
              </button>
            </div>
          </div>

          <dl className="cifras">
            <div>
              <dt>Equipos con trabajo</dt>
              <dd>{resumen.length}</dd>
            </div>
            <div>
              <dt>HM reportado (h)</dt>
              <dd>{horas(suma(resumen.map((e) => e.hm)))}</dd>
            </div>
            <div>
              <dt>Viajes de volquete</dt>
              <dd>{entero(viajes)}</dd>
            </div>
          </dl>

          <Tabla resumen={resumen} />
          <Nota resumen={resumen} />
          <div className="graficos">
            <Rutas f={f} resumen={resumen} cambiar={cambiar} />
            <GraficoDiario filas={delPeriodo} fechas={visibles} elegidos={f.dias} alElegir={(d) => cambiar({ dias: f.dias.length === 1 && f.dias[0] === d ? [] : [d] })} />
          </div>
        </main>
      </div>
    </>
  );
}
