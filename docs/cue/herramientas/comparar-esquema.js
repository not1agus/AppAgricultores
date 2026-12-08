// Compara el árbol del Excel con el JSON Schema oficial: qué rutas están solo en uno
// y cuáles tienen distinta obligatoriedad.
// Uso: node comparar-esquema.js <schema.json> <estructura-cuaderno-3.11.4.json>
const fs = require('node:fs');

function rutasEsquema(nodo, prefijo, salida) {
  const n = nodo.items || nodo;
  if (!n.properties) return salida;
  const req = n.required || [];
  for (const [k, v] of Object.entries(n.properties)) {
    const p = prefijo + '.' + k;
    const vv = v.items || v;
    salida.push({ path: p, req: req.includes(k), group: !!vv.properties });
    rutasEsquema(v, p, salida);
  }
  return salida;
}

function compararEsquema(esquema, nodos) {
  const sch = rutasEsquema(esquema.properties.CUADERNO.items, 'CUADERNO', []);
  const norm = (p) => p.toLowerCase();
  const xl = nodos.map((n) => ({ path: n.path, req: n.occ === '*' || n.occ === '1' || n.occ.startsWith('1..') }));
  const enEsquema = new Map(sch.map((x) => [norm(x.path), x]));
  const enExcel = new Map(xl.map((x) => [norm(x.path), x]));
  return {
    soloExcel: xl.filter((x) => !enEsquema.has(norm(x.path))).map((x) => x.path),
    soloEsquema: sch.filter((x) => !enExcel.has(norm(x.path))).map((x) => x.path),
    obligatoriedadDistinta: xl
      .filter((x) => enEsquema.has(norm(x.path)) && enEsquema.get(norm(x.path)).req !== x.req)
      .map((x) => ({ path: x.path, excel: x.req, esquema: enEsquema.get(norm(x.path)).req })),
  };
}

module.exports = { compararEsquema };

if (require.main === module) {
  const [esquema, estructura] = process.argv.slice(2).map((p) => JSON.parse(fs.readFileSync(p, 'utf8')));
  const d = compararEsquema(esquema, estructura);
  console.log(`Solo en Excel (${d.soloExcel.length}):`);
  d.soloExcel.forEach((p) => console.log('  ' + p));
  console.log(`\nSolo en esquema (${d.soloEsquema.length}):`);
  d.soloEsquema.forEach((p) => console.log('  ' + p));
  console.log(`\nObligatoriedad distinta (${d.obligatoriedadDistinta.length}):`);
  d.obligatoriedadDistinta.forEach((x) => console.log(`  ${x.path} excel=${x.excel} esquema=${x.esquema}`));
}
