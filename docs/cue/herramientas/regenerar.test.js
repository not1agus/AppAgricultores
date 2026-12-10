// Comprueba que la referencia del repo sale tal cual del Excel oficial.
// Necesita el Excel descomprimido (ver LEEME.md) en CUE_XLSX_DIR; sin él, se salta.
// Ejecutar: node --test docs/cue/herramientas/regenerar.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const DIR = process.env.CUE_XLSX_DIR;
const REF = path.join(__dirname, '..', 'estructura-cuaderno-3.11.4.json');
const HOJA = 'xl/worksheets/sheet5.xml'; // EstructuraCuadernoWS

const sinExcel = !DIR || !fs.existsSync(path.join(DIR, HOJA));

test('regenerar desde el Excel da exactamente la referencia', { skip: sinExcel && 'falta CUE_XLSX_DIR' }, () => {
  const { hojaATsv } = require('./xlsx-a-tsv');
  const { tsvAEstructura } = require('./tsv-a-estructura');
  const nodos = tsvAEstructura(hojaATsv(DIR, HOJA));
  assert.deepEqual(nodos, JSON.parse(fs.readFileSync(REF, 'utf8')));
});

test('la referencia tiene 402 campos, 175 obligatorios y 19 secciones', () => {
  const { resumen } = require('./tsv-a-estructura');
  const r = resumen(JSON.parse(fs.readFileSync(REF, 'utf8')));
  assert.equal(r.campos, 402);
  assert.equal(r.obligatorios, 175);
  assert.equal(r.secciones.length, 19);
  assert.ok(r.rutas.has('CUADERNO.ActividadesExplotacion.TratamFito.ProductosFito.MateriaActivaFormulado.MateriaActiva'));
});

test('cada regla de reglas-3.11.4.md sale de una observación real del Excel', () => {
  const { extraerReglas, leerTablaReglas } = require('./extraer-reglas');
  const nodos = JSON.parse(fs.readFileSync(REF, 'utf8'));
  const generadas = new Map(extraerReglas(nodos).map((r) => [r.id, r]));
  const tabla = leerTablaReglas(fs.readFileSync(path.join(__dirname, '..', 'reglas-3.11.4.md'), 'utf8'));
  assert.ok(tabla.length > 0);
  for (const fila of tabla) {
    assert.ok(generadas.has(fila.id), `${fila.id} no sale del Excel`);
    assert.equal(fila.ruta, generadas.get(fila.id).ruta, fila.id);
  }
  assert.equal(tabla.length, generadas.size, 'todas las candidatas están en la tabla (aceptadas o descartadas)');
});
