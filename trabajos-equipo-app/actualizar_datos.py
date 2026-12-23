"""Extrae de HORAS EQUIPOS.xlsx solo los campos del reporte y los escribe en src/base.json.

Uso:  python3 actualizar_datos.py "HORAS EQUIPOS.xlsx" [index.html ya construido]

Con el segundo argumento también reemplaza los datos dentro del HTML publicado, sin necesidad de Node.
No se exportan nombres de operadores ni supervisores: el repositorio es público.
"""
import collections, datetime as dt, json, pathlib, re, sys
import openpyxl

TIPOS = {'VQ': 'Volquete', 'CF': 'Cargador frontal', 'EX': 'Excavadora', 'MO': 'Motoniveladora', 'RO': 'Rodillo',
         'TR': 'Tractor de oruga', 'CH': 'Chancadora', 'ZR': 'Zaranda', 'TC': 'Trituradora de cono', 'PE': 'Perforadora'}
# Hojas y columnas (base 0): hm inicial, hm final, horas, origen, destino, viajes
HOJAS = {'REGISTRO_HM': (11, 12, 13, 14, None, None), 'VOLQUETES_TON': (11, 12, 13, 14, 15, 19), 'PERFORACION': (12, 13, 14, 15, None, None)}
RUTAS = ['J4 a TC', 'TC a CRF', 'DME a TC', 'TC a DME', 'J4 a J1', 'J4 a DME', 'TC interno']
OTRAS = 'Otras rutas'
HORA = r'\d{1,2}:\d{2}\s*[-–]\s*\d{1,2}:\d{2}'
STANDBY = re.compile(r'(?i)stand\s?-?by[^.;,:]*?((?:' + HORA + r')(?:(?:,| y|, y)\s*' + HORA + r')*)')
num = lambda v: isinstance(v, (int, float)) and not isinstance(v, bool)
lugar = lambda v: 'DME' if v in ('DME', 'DME-2') else v


def ruta(origen, destino):
    o, d = lugar(origen), lugar(destino)
    if o == d == 'TC':
        return 'TC interno'
    r = f'{o} a {d}'
    return r if r in RUTAS else OTRAS


def minutos_standby(texto):
    total = 0
    for m in STANDBY.finditer(texto):
        for a, b, c, d in re.findall(r'(\d{1,2}):(\d{2})\s*[-–]\s*(\d{1,2}):(\d{2})', m[1]):
            t = (int(c) * 60 + int(d)) - (int(a) * 60 + int(b))
            t += 1440 if t < 0 else 0
            total += t if t <= 720 else 0
    return total


def fuente(texto):
    m = re.search(r'([^.:()]*?[^:()]*?\.pdf)\s*,?\s*p\.\s*(\d+)', texto.split('Fuente:')[-1]) if 'Fuente:' in texto else None
    return (m[1].strip(), int(m[2])) if m else (None, None)


def extraer(ruta_xlsx):
    wb = openpyxl.load_workbook(ruta_xlsx, read_only=True, data_only=True)
    listas = {k: [] for k in ('equipos', 'actividades', 'rutas', 'lugares', 'fuentes')}
    def idx(lista, v):
        if v is None:
            return -1
        if v not in listas[lista]:
            listas[lista].append(v)
        return listas[lista].index(v)
    for r in RUTAS + [OTRAS]:
        idx('rutas', r)
    placas, partidas, filas = {}, {}, []
    crudas = [(h, r) for h in HOJAS for r in wb[h].iter_rows(min_row=5, values_only=True) if isinstance(r[1], dt.datetime) and r[5]]
    for _, r in crudas:
        if r[6]: placas[r[5]] = str(r[6])
        if r[8] and r[9]: partidas[str(r[8])] = re.sub(r'\s+', ' ', r[9]).strip()
    for hoja, r in crudas:
        c = HOJAS[hoja]
        hi, hf, h = r[c[0]], r[c[1]], r[c[2]]
        if not num(h):  # fórmula sin valor guardado: se calcula igual que en el libro
            h = hf - hi if num(hi) and num(hf) else 0
        texto = str(r[10] or '')
        o = r[c[3]]; d = r[c[4]] if c[4] else None; v = (r[c[5]] or 0) if c[5] else 0
        pdf, pag = fuente(texto)
        filas.append([r[1].strftime('%Y-%m-%d'), 0 if r[2] == 'DIA' else 1, idx('equipos', r[5]),
                      idx('actividades', partidas.get(str(r[8]), None) if r[8] else None),
                      idx('rutas', ruta(o, d)) if hoja == 'VOLQUETES_TON' and v else -1,
                      idx('lugares', o), idx('lugares', d), v, round(h, 2), minutos_standby(texto), idx('fuentes', pdf), pag or 0])
    filas.sort(key=lambda f: (f[0], f[1], listas['equipos'][f[2]]))
    return {'corte': filas[-1][0], 'generado': dt.date.today().isoformat(),
            'equipos': [[e, placas.get(e, ''), e[:2]] for e in listas['equipos']], 'tipos': TIPOS,
            **{k: v for k, v in listas.items() if k != 'equipos'}, 'filas': filas}


if __name__ == '__main__':
    base = extraer(sys.argv[1])
    txt = json.dumps(base, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    pathlib.Path(__file__).with_name('src').joinpath('base.json').write_text(txt, encoding='utf-8')
    for html in sys.argv[2:]:
        p = pathlib.Path(html); s = p.read_text(encoding='utf-8')
        s, n = re.subn(r'(<script type="application/json" id="base">).*?(</script>)', lambda m: m[1] + txt + m[2], s, flags=re.S)
        assert n == 1, 'No se encontró el bloque de datos en ' + html
        p.write_text(s, encoding='utf-8')
    print(len(base['filas']), 'registros, corte', base['corte'], '|', len(txt) // 1024, 'KB')
