// Convierte la hoja EstructuraCuadernoWS (en TSV) en el árbol de campos del cuaderno.
// Respeta las llaves { }, también cuando los hijos van en la misma columna que el grupo
// (caso MateriaActivaFormulado).
// Uso: node tsv-a-estructura.js <ws.tsv> <estructura-cuaderno-3.11.4.json>
const fs = require('node:fs');

const ultimaColumna = (fila) => {
  for (let d = 6; d >= 0; d--) if ((fila[d] || '').trim()) return d;
  return -1;
};

/** @returns {Array<{name,depth,path,occ,type,format,desc,obs,group,row}>} */
function tsvAEstructura(tsv) {
  const filas = tsv.split(/\r?\n/).filter(Boolean).map((l) => l.split('\t')).slice(1);
  const nodos = [];
  const pila = [];
  let llavePlana = -1; // grupo con llave cuyos hijos van en su misma columna
  filas.forEach((r, i) => {
    let depth = ultimaColumna(r);
    if (depth < 0) return;
    const raw = r[depth].trim();
    if (raw === '}') {
      if (depth === llavePlana) llavePlana = -1;
      return;
    }
    const abrePlana = /{s*$/.test(raw) && ultimaColumna(filas[i + 1] || []) === depth;
    if (llavePlana >= 0 && depth === llavePlana) depth = llavePlana + 1;
    const occ = (r[7] || '').trim();
    const group = /\{\s*$/.test(raw) || /^(0|1)\.\.(n|1)$/.test(r[7] || '') || (r[7] || '') === '1';
    const name = raw.replace(/\s*\{\s*$/, '').trim();
    while (pila.length && pila[pila.length - 1].depth >= depth) pila.pop();
    const padre = pila[pila.length - 1];
    const nodo = {
      name,
      depth,
      path: padre ? padre.path + '.' + name : name,
      occ,
      type: (r[8] || '').trim(),
      format: (r[9] || '').trim(),
      desc: (r[10] || '').trim(),
      obs: (r[11] || '').trim(),
      group,
      row: i + 2,
    };
    nodos.push(nodo);
    pila.push(nodo);
    if (abrePlana) llavePlana = depth;
  });
  return nodos;
}

const esSeccion = (n) =>
  n.depth === 2 &&
  (n.path.startsWith('CUADERNO.ActividadesExplotacion.') || n.path.startsWith('CUADERNO.DatosExplotacion.'));

function resumen(nodos) {
  const hojas = nodos.filter((n) => !n.group);
  return {
    campos: hojas.length,
    obligatorios: hojas.filter((n) => n.occ === '*').length,
    secciones: nodos.filter(esSeccion).map((n) => n.name),
    rutas: new Set(nodos.map((n) => n.path)),
  };
}

module.exports = { tsvAEstructura, resumen, esSeccion };

if (require.main === module) {
  const [entrada, salida] = process.argv.slice(2);
  const nodos = tsvAEstructura(fs.readFileSync(entrada, 'utf8'));
  fs.writeFileSync(salida, JSON.stringify(nodos, null, 1));
  const r = resumen(nodos);
  console.log(`nodos ${nodos.length} | campos ${r.campos} | obligatorios ${r.obligatorios} | secciones ${r.secciones.length}`);
}
