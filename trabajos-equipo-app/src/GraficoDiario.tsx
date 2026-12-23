import { useLayoutEffect, useRef, useState } from 'react';
import { ddmm, ddmmaaaa, entero, horas, type Fila } from './datos';

interface Props {
  filas: Fila[];
  fechas: string[];
  elegidos: string[];
  alElegir: (dia: string) => void;
}

const ALTO = 270;
const BANDA_MIN = 17; // ancho mínimo por día para que la etiqueta girada se lea
const BANDA_HORIZONTAL = 30; // desde aquí la cifra cabe sin girar
const M = { arriba: 34, abajo: 24, izq: 40 };

function escala(max: number): number[] {
  if (max <= 0) return [0, 1];
  const bruto = max / 4;
  const p = 10 ** Math.floor(Math.log10(bruto));
  const paso = [1, 2, 2.5, 5, 10].map((k) => k * p).find((s) => s >= bruto && (s >= 1 ? Number.isInteger(s) : true))!;
  return Array.from({ length: Math.ceil(max / paso) + 1 }, (_, i) => i * paso);
}

export function GraficoDiario({ filas, fechas, elegidos, alElegir }: Props) {
  const [medida, setMedida] = useState<'viajes' | 'hm'>('viajes');
  const [activo, setActivo] = useState<number | null>(null);
  const caja = useRef<HTMLDivElement>(null);
  const [disponible, setDisponible] = useState(600);
  useLayoutEffect(() => {
    const ro = new ResizeObserver(([e]) => setDisponible(e.contentRect.width));
    ro.observe(caja.current!);
    return () => ro.disconnect();
  }, []);

  const porDia = new Map(fechas.map((d) => [d, { viajes: 0, hm: 0 }]));
  for (const r of filas) {
    const d = porDia.get(r[0]);
    if (d) {
      d.viajes += r[7];
      d.hm += r[8];
    }
  }
  const valores = fechas.map((d) => porDia.get(d)![medida]);
  const max = Math.max(0, ...valores);
  const marcas = escala(max);
  const tope = marcas.at(-1)!;
  const ancho = Math.max(disponible, M.izq + fechas.length * BANDA_MIN);
  const banda = (ancho - M.izq) / Math.max(1, fechas.length);
  const barra = Math.min(24, Math.max(3, banda - (banda > 12 ? 5 : 2)));
  // Si no caben todos los días, se empieza mostrando los más recientes.
  useLayoutEffect(() => {
    caja.current!.scrollLeft = ancho;
  }, [ancho]);
  const y = (v: number) => ALTO - M.abajo - (v / tope) * (ALTO - M.arriba - M.abajo);
  const girada = banda < BANDA_HORIZONTAL;
  const cada = Math.ceil(46 / banda);
  const iMax = valores.indexOf(max);
  const dato = activo === null ? null : fechas[activo];
  const x = (i: number) => M.izq + i * banda + banda / 2;

  return (
    <section className="panel" aria-labelledby="t-dias">
      <div className="panel-cab">
        <h2 id="t-dias">{medida === 'viajes' ? 'Viajes por día' : 'Horas de horómetro por día'}</h2>
        <div className="segmento">
          <button aria-pressed={medida === 'viajes'} onClick={() => setMedida('viajes')}>
            Viajes
          </button>
          <button aria-pressed={medida === 'hm'} onClick={() => setMedida('hm')}>
            HM
          </button>
        </div>
      </div>
      <div className="grafico" ref={caja}>
        <div style={{ width: ancho, position: 'relative' }} onPointerLeave={() => setActivo(null)}>
          <svg width={ancho} height={ALTO} role="img" aria-label={`${medida === 'viajes' ? 'Viajes' : 'Horas'} por día. Máximo ${entero(max)} el ${fechas[iMax] ? ddmmaaaa(fechas[iMax]) : ''}.`}>
            {marcas.map((v) => (
              <g key={v}>
                <line x1={M.izq} x2={ancho} y1={y(v)} y2={y(v)} className={v ? 'guia' : 'eje'} />
                <text x={M.izq - 8} y={y(v) + 4} textAnchor="end">
                  {entero(v)}
                </text>
              </g>
            ))}
            {fechas.map((d, i) => {
              const alto = y(0) - y(valores[i]);
              const r = Math.min(3, alto, barra / 2);
              const x0 = x(i) - barra / 2;
              const apagada = elegidos.length > 0 && !elegidos.includes(d);
              return (
                <g key={d} onPointerEnter={() => setActivo(i)} onClick={() => alElegir(d)} className="dia">
                  <rect x={M.izq + i * banda} y={0} width={banda} height={ALTO} fill="transparent" />
                  {alto > 0 && (
                    <path
                      className={'barra' + (apagada ? ' apagada' : '') + (activo === i ? ' activa' : '')}
                      d={`M${x0} ${y(0)}V${y(valores[i]) + r}q0 ${-r} ${r} ${-r}h${barra - 2 * r}q${r} 0 ${r} ${r}V${y(0)}Z`}
                    />
                  )}
                  <text
                    className={'cifra' + (apagada ? ' apagada' : '')}
                    {...(girada
                      ? { transform: `translate(${x(i) + 5} ${y(valores[i]) - 5}) rotate(-90)` }
                      : { x: x(i), y: y(valores[i]) - 6, textAnchor: 'middle' as const })}
                  >
                    {entero(valores[i])}
                  </text>
                  {i % cada === 0 && x(i) > M.izq + 10 && x(i) < ancho - 14 && (
                    <text x={x(i)} y={ALTO - 6} textAnchor="middle">
                      {ddmm(d)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
          {dato && (
            <div className="globo" style={{ left: Math.min(ancho - 80, Math.max(80, x(activo!))) }}>
              <strong>{medida === 'viajes' ? `${entero(valores[activo!])} viajes` : `${horas(valores[activo!])} h`}</strong>
              {ddmmaaaa(dato)}
            </div>
          )}
        </div>
      </div>
      <p className="ayuda">Toca una barra para ver solo ese día; tócala otra vez para quitarlo.</p>
    </section>
  );
}
