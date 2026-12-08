// Saca del árbol del Excel las observaciones que expresan reglas entre campos.
// La lista resultante se revisa a mano en reglas-3.11.4.md: cada candidata queda
// como regla o como descartada con su motivo.
// Uso: node extraer-reglas.js <estructura-cuaderno-3.11.4.json> <reglas-3.11.4.md>
const fs = require('node:fs');

const PALABRAS = [
  'nunca',
  'al menos',
  'obligatorio si',
  'obligatorio en caso',
  'obligatorio para',
  'obligatorio cuando',
  'no se puede',
  'no puede',
  'deben',
  'junto con',
];

const SECCIONES_TEXTO = /actividad de (pastoreo|cubierta|cosecha|siembra|riego)/i;

function tipoDe(obs) {
  const t = obs.toLowerCase();
  if (SECCIONES_TEXTO.test(obs)) return 'entre_secciones';
  if (t.includes('al menos') || t.includes('no puede indicarse no a la vez')) return 'al_menos_uno';
  if (t.includes('nunca') || t.includes('no se pueden indicar') || t.includes('no se puede indicar')) return 'exclusion';
  if (/obligatorio (si|en caso|para|cuando)/.test(t) || t.includes('junto con')) return 'condicional';
  return 'formato';
}

function seccionDe(ruta) {
  const partes = ruta.split('.');
  if (partes[1] === 'ActividadesExplotacion' || partes[1] === 'DatosExplotacion') return partes[2] || 'CABECERA';
  return 'CABECERA';
}

/** @returns {{id:string, seccion:string, ruta:string, tipo:string, texto:string}[]} en orden del Excel */
function extraerReglas(nodos) {
  const contador = new Map();
  const reglas = [];
  for (const n of nodos) {
    const texto = (n.obs || '').replace(/\s+/g, ' ').trim();
    if (!texto || !PALABRAS.some((p) => texto.toLowerCase().includes(p))) continue;
    const seccion = seccionDe(n.path);
    const nn = (contador.get(seccion) || 0) + 1;
    contador.set(seccion, nn);
    reglas.push({ id: `R-${seccion}-${String(nn).padStart(2, '0')}`, seccion, ruta: n.path, tipo: tipoDe(texto), texto });
  }
  return reglas;
}

const bolsa = (texto) => texto.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(Boolean).sort().join(' ');
const padreDe = (ruta) => ruta.split('.').slice(0, -1).join('.');

/**
 * Separa las reglas de las duplicadas: la misma observación repetida en los dos campos
 * de una pareja (DGC/DGCAjena, Dosis/Cantidad, ROMA/REGANIP…) es una sola regla.
 */
function clasificar(reglas) {
  const aceptadas = [];
  const descartadas = [];
  for (const r of reglas) {
    const igual = aceptadas.find(
      (a) => a.seccion === r.seccion && padreDe(a.ruta) === padreDe(r.ruta) && bolsa(a.texto) === bolsa(r.texto),
    );
    if (igual) descartadas.push({ ...r, motivo: `Misma regla que ${igual.id} (la observación se repite en el otro campo de la pareja)` });
    else aceptadas.push(r);
  }
  return { aceptadas, descartadas };
}

const celda = (s) => s.replace(/\|/g, '\\|');

function reglasAMd(reglas) {
  const { aceptadas, descartadas } = clasificar(reglas);
  const L = [
    '# Reglas entre campos del Cuaderno Único (CUE) — versión 3.11.4',
    '',
    'Generado con `herramientas/extraer-reglas.js` a partir de las observaciones de `EstructuraCuadernoWS` que contienen alguna de estas expresiones: ' +
      PALABRAS.map((p) => '"' + p + '"').join(', ') +
      '. Revisado a mano. Cada fila de "Reglas" tiene su entrada en `backend/src/modules/cue/cue.rules.ts`; las reglas de una sección se implementan en la fase de esa sección.',
    '',
    'Tipos: `exclusion` (nunca los dos), `al_menos_uno`, `condicional` (obligatorio según otro dato), `entre_secciones` (exige otra actividad) y `formato` (forma del grupo).',
    '',
    `## Reglas (${aceptadas.length})`,
    '',
    '| Id | Ruta | Tipo | Observación del Excel |',
    '|---|---|---|---|',
    ...aceptadas.map((r) => `| ${r.id} | \`${r.ruta}\` | ${r.tipo} | ${celda(r.texto)} |`),
    '',
    `## Descartadas (${descartadas.length})`,
    '',
    '| Id | Ruta | Motivo |',
    '|---|---|---|',
    ...descartadas.map((r) => `| ${r.id} | \`${r.ruta}\` | ${celda(r.motivo)} |`),
  ];
  return L.join('\n') + '\n';
}

/** Lee las filas `| R-… | ruta | …` de las dos tablas (reglas y descartadas). */
function leerTablaReglas(md) {
  return md
    .split(/\r?\n/)
    .filter((l) => /^\|\s*R-/.test(l))
    .map((l) => {
      const c = l.split(/(?<!\\)\|/).map((x) => x.trim());
      return { id: c[1], ruta: c[2].replace(/`/g, '') };
    });
}

module.exports = { extraerReglas, clasificar, reglasAMd, leerTablaReglas, PALABRAS };

if (require.main === module) {
  const [estructura, salida] = process.argv.slice(2);
  fs.writeFileSync(salida, reglasAMd(extraerReglas(JSON.parse(fs.readFileSync(estructura, 'utf8')))));
}
