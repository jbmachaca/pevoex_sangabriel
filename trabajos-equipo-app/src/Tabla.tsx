import { Fragment, useState } from 'react';
import { base, ddmmaaaa, entero, horas, suma, type Resumen } from './datos';

const fotos = import.meta.glob<string>('./img/[A-Z][A-Z].webp', { eager: true, import: 'default' });
const foto = (tipo: string) => fotos[`./img/${tipo}.webp`];
const LIMITE = 200;

function Partes({ registros }: { registros: Resumen['registros'] }) {
  const orden = [...registros].reverse();
  return (
    <div className="partes">
      <table>
        <thead>
          <tr>
            <th>Fecha</th>
            <th>Turno</th>
            <th>Actividad</th>
            <th>Ruta</th>
            <th className="n">Viajes</th>
            <th className="n">HM</th>
            <th>Parte de origen</th>
          </tr>
        </thead>
        <tbody>
          {orden.slice(0, LIMITE).map((r, i) => (
            <tr key={i}>
              <td>{ddmmaaaa(r[0])}</td>
              <td>{r[1] ? 'Noche' : 'Día'}</td>
              <td>{base.actividades[r[3]] ?? 'Sin partida'}</td>
              <td>{r[4] < 0 ? '–' : `${base.lugares[r[5]] ?? '?'} a ${base.lugares[r[6]] ?? 'sin destino'}`}</td>
              <td className="n">{r[4] < 0 ? '–' : entero(r[7])}</td>
              <td className="n">{horas(r[8])}</td>
              <td className="origen">{r[10] < 0 ? 'Sin página registrada' : `${base.fuentes[r[10]]}, p. ${r[11]}`}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {orden.length > LIMITE && <p className="ayuda">Se muestran los {LIMITE} registros más recientes de {entero(orden.length)}. El Excel los trae todos.</p>}
    </div>
  );
}

export function Tabla({ resumen }: { resumen: Resumen[] }) {
  const [abierto, setAbierto] = useState<number | null>(null);
  const rutas = base.rutas.map((_, i) => i).filter((i) => resumen.some((e) => e.viajes[i]));
  if (!resumen.length) return <p className="vacio">Ningún equipo tiene horas ni viajes con estos filtros.</p>;
  return (
    <div className="tabla-caja">
      <table className="tabla">
        <thead>
          <tr>
            <th scope="col">Equipo</th>
            <th scope="col">Tipo de equipo</th>
            <th scope="col">HM reportado (h)</th>
            {rutas.map((i) => (
              <th scope="col" key={i}>
                {base.rutas[i]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {resumen.map((e) => {
            const [codigo, placa, tipo] = base.equipos[e.equipo];
            const ver = abierto === e.equipo;
            return (
              <Fragment key={codigo}>
                <tr className={ver ? 'fila abierta' : 'fila'} onClick={() => setAbierto(ver ? null : e.equipo)}>
                  <th scope="row">
                    <button aria-expanded={ver} aria-label={`${codigo}: ver sus partes`}>
                      <span>
                        {codigo}
                        {tipo === 'VQ' && <small>{placa}</small>}
                      </span>
                      <img src={foto(tipo)} alt="" width="72" height="40" />
                    </button>
                  </th>
                  <td className="tipo">{base.tipos[tipo]}</td>
                  <td className="hm" data-t="HM (h)">
                    {horas(e.hm)}
                  </td>
                  {rutas.map((i) => (
                    <td key={i} data-t={base.rutas[i]} className={e.viajes[i] ? 'viaje' : 'viaje nada'}>
                      {e.viajes[i] ? entero(e.viajes[i]) : '–'}
                    </td>
                  ))}
                </tr>
                {ver && (
                  <tr className="detalle">
                    <td colSpan={3 + rutas.length}>
                      <Partes registros={e.registros} />
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" colSpan={2}>
              Total
            </th>
            <td data-t="HM (h)">{horas(suma(resumen.map((e) => e.hm)))}</td>
            {rutas.map((i) => (
              <td key={i} data-t={base.rutas[i]}>
                {entero(suma(resumen.map((e) => e.viajes[i])))}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
