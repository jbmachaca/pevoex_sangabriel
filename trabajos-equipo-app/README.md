# Reporte de trabajos por equipo

Tablero en React con las horas de horómetro y los viajes de cada equipo, tomados de `HORAS EQUIPOS.xlsx` (hojas `REGISTRO_HM`, `VOLQUETES_TON` y `PERFORACION`).

- Página publicada: `../trabajos-equipo/index.html`, un solo archivo que también abre sin internet.
- Versiones anteriores: `../trabajos-equipo/versiones/`, una carpeta por versión con su fecha.

## Actualizar los datos

```
pip install openpyxl
python3 actualizar_datos.py "HORAS EQUIPOS.xlsx" ../trabajos-equipo/index.html
```

El script reemplaza los datos dentro de la página; no hace falta volver a construirla.

## Cambiar el diseño

```
npm install
npm run dev
npm run build
```

La construcción sale en `dist/index.html`. Cópiala a `../trabajos-equipo/` y a una carpeta de versión nueva.

## Criterios

- Mes valorizable: del 25 al 24.
- DME agrupa DME y DME-2. "TC interno" son los viajes de TC a TC. Las rutas poco frecuentes van en "Otras rutas".
- Si una fila no tiene horas calculadas, se usa HM final menos HM inicial.
- El standby se lee de los textos del parte que traen hora de inicio y fin; los que no traen hora no se suman.
- El repositorio es público: no se exportan nombres de operadores ni supervisores.
