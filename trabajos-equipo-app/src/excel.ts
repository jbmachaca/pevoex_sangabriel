import { strToU8, zipSync } from 'fflate';
import { base, mesDe, resumir, suma, type Fila } from './datos';

// Índices de estilo definidos en ESTILOS (cellXfs).
const E = { normal: 0, cabecera: 1, fecha: 2, horas: 3, titulo: 4, mes: 5, totalHoras: 6, entero: 7, totalEntero: 8, total: 9 };
type Celda = { v: string | number; s?: number; f?: string } | null;

const ESTILOS = `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="mmmm\\ yyyy"/></numFmts><fonts count="4"><font><sz val="10"/><name val="Calibri"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="14"/><color rgb="FF0D3B8E"/><name val="Calibri"/></font><font><b/><sz val="10"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0D3B8E"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDCE9F8"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="10"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="4" applyNumberFormat="1"/><xf fontId="2" applyFont="1"/><xf numFmtId="165" applyNumberFormat="1"/><xf numFmtId="4" fontId="3" fillId="3" applyNumberFormat="1" applyFont="1" applyFill="1"/><xf numFmtId="3" applyNumberFormat="1"/><xf numFmtId="3" fontId="3" fillId="3" applyNumberFormat="1" applyFont="1" applyFill="1"/><xf fontId="3" fillId="3" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

const xml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const columna = (i: number): string => (i >= 26 ? columna(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));
const serie = (fecha: string) => Date.parse(fecha + 'T00:00:00Z') / 864e5 + 25569;

function hoja(filas: Celda[][], anchos: number[], cabecera: number, filtro: boolean) {
  const datos = filas
    .map((f, i) => {
      const celdas = f.map((c, j) => {
        if (!c) return '';
        const ref = `r="${columna(j)}${i + 1}" s="${c.s ?? 0}"`;
        return typeof c.v === 'number'
          ? `<c ${ref}>${c.f ? `<f>${xml(c.f)}</f>` : ''}<v>${c.v}</v></c>`
          : `<c ${ref} t="inlineStr"><is><t xml:space="preserve">${xml(c.v)}</t></is></c>`;
      });
      return `<row r="${i + 1}"${i + 1 === cabecera ? ' ht="30" customHeight="1"' : ''}>${celdas.join('')}</row>`;
    })
    .join('');
  const ultima = columna(anchos.length - 1);
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane ySplit="${cabecera}" topLeftCell="A${cabecera + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${anchos
    .map((a, i) => `<col min="${i + 1}" max="${i + 1}" width="${a}" customWidth="1"/>`)
    .join('')}</cols><sheetData>${datos}</sheetData>${filtro ? `<autoFilter ref="A${cabecera}:${ultima}${Math.max(filas.length, cabecera + 1)}"/>` : ''}</worksheet>`;
}

const COLUMNAS: [string, number][] = [
  ['Fecha', 11], ['Mes valorizable', 16], ['Turno', 8], ['Equipo', 10], ['Placa / serie', 20], ['Tipo de equipo', 20], ['Actividad', 46],
  ['Origen', 14], ['Destino', 18], ['Ruta', 13], ['Viajes', 8], ['HM reportado (h)', 11], ['Standby anotado (h)', 11], ['Fuente', 50], ['Página', 8],
];

export function crearLibro(filas: Fila[], alcance: string): Uint8Array {
  const cab = (t: string): Celda => ({ v: t, s: E.cabecera });
  const txt = (lista: string[], i: number): Celda => (i < 0 ? null : { v: lista[i] });
  const registros = filas.map((r): Celda[] => {
    const [codigo, placa, tipo] = base.equipos[r[2]];
    return [
      { v: serie(r[0]), s: E.fecha }, { v: serie(mesDe(r[0], true) + '-01'), s: E.mes }, { v: r[1] ? 'NOCHE' : 'DÍA' }, { v: codigo }, { v: placa },
      { v: base.tipos[tipo] }, txt(base.actividades, r[3]), txt(base.lugares, r[5]), txt(base.lugares, r[6]), txt(base.rutas, r[4]),
      { v: r[7], s: E.entero }, { v: r[8], s: E.horas }, r[9] ? { v: +(r[9] / 60).toFixed(2), s: E.horas } : null, txt(base.fuentes, r[10]), r[11] ? { v: r[11] } : null,
    ];
  });

  const resumen = resumir(filas);
  const rutas = base.rutas.map((_, i) => i).filter((i) => resumen.some((e) => e.viajes[i]));
  const n = filas.length + 1;
  const rango = (c: string) => `Base!$${c}$2:$${c}$${n}`;
  const primera = 5;
  const ultima = primera + resumen.length - 1;
  const total = (col: number, valor: number, s: number): Celda => ({ v: valor, s, f: `SUM(${columna(col)}${primera}:${columna(col)}${ultima})` });
  const reporte: Celda[][] = [
    [{ v: 'Reporte de trabajos por equipo', s: E.titulo }],
    [{ v: alcance }],
    [],
    [cab('Equipo'), cab('Placa / serie'), cab('Tipo de equipo'), cab('HM reportado (h)'), ...rutas.map((i) => cab(base.rutas[i])), cab('Total viajes')],
    ...resumen.map((e, k): Celda[] => {
      const fila = primera + k;
      const [codigo, placa, tipo] = base.equipos[e.equipo];
      return [
        { v: codigo }, { v: placa }, { v: base.tipos[tipo] },
        { v: +e.hm.toFixed(2), s: E.horas, f: `SUMIFS(${rango('L')},${rango('D')},$A${fila})` },
        ...rutas.map((i, j): Celda => ({ v: e.viajes[i], s: E.entero, f: `SUMIFS(${rango('K')},${rango('D')},$A${fila},${rango('J')},${columna(4 + j)}$4)` })),
        { v: suma(e.viajes), s: E.entero, f: `SUMIFS(${rango('K')},${rango('D')},$A${fila})` },
      ];
    }),
  ];
  if (resumen.length)
    reporte.push([
      { v: 'Total', s: E.total }, { v: '', s: E.total }, { v: '', s: E.total },
      total(3, +suma(resumen.map((e) => e.hm)).toFixed(2), E.totalHoras),
      ...rutas.map((i, j) => total(4 + j, suma(resumen.map((e) => e.viajes[i])), E.totalEntero)),
      total(4 + rutas.length, suma(resumen.map((e) => suma(e.viajes))), E.totalEntero),
    ]);

  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const paq = 'http://schemas.openxmlformats.org/package/2006';
  const tipoXl = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  const partes: Record<string, string> = {
    '[Content_Types].xml': `<Types xmlns="${paq}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${tipoXl}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${tipoXl}.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="${tipoXl}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${tipoXl}.styles+xml"/></Types>`,
    '_rels/.rels': `<Relationships xmlns="${paq}/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${rel}"><sheets><sheet name="Base" sheetId="1" r:id="rId1"/><sheet name="Reporte" sheetId="2" r:id="rId2"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">Base!$A$1:$O$${Math.max(n, 2)}</definedName></definedNames><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${paq}/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': ESTILOS,
    'xl/worksheets/sheet1.xml': hoja([COLUMNAS.map(([t]) => cab(t)), ...registros], COLUMNAS.map(([, a]) => a), 1, true),
    'xl/worksheets/sheet2.xml': hoja(reporte, [12, 20, 20, 12, ...rutas.map(() => 11), 11], 4, false),
  };
  return zipSync(Object.fromEntries(Object.entries(partes).map(([k, v]) => [k, strToU8(v)])));
}

export function descargar(filas: Fila[], alcance: string, nombre: string) {
  const url = URL.createObjectURL(new Blob([crearLibro(filas, alcance) as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nombre });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
