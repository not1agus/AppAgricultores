// Genera la referencia legible campos-cuaderno-3.11.4.md a partir del árbol y del esquema.
// Uso: node estructura-a-md.js <estructura-cuaderno-3.11.4.json> <schema.json> <campos-cuaderno-3.11.4.md>
const fs = require('node:fs');
const { compararEsquema } = require('./comparar-esquema');

const esc = (s) => (s || '').replace(/\|/g, '\\|');

function estructuraAMd(t, esquema) {
  const d = compararEsquema(esquema, t);
  const soloExcel = new Set(d.soloExcel);
  const oblDistinta = new Map(d.obligatoriedadDistinta.map((x) => [x.path, `excel=${x.excel} esquema=${x.esquema}`]));
  const L = [];
  L.push('# Campos del Cuaderno Único (CUE) — versión 3.11.4');
  L.push('');
  L.push(
    'Generado a partir de la hoja `EstructuraCuadernoWS` de `BdcSix-DS-DisenoCUE_descriptor.xlsx` (Anexo VI, Interfaz Único Común v4.10, FEGA) y contrastado con `BdcSix-DS-DisenoCUE_3.11.4.schema.json`. No editar a mano: es la referencia contra la que se comprueba que la app cubre todo.',
  );
  L.push('');
  L.push(
    'Columnas: **Oblig.** `*` obligatorio, `1`/`1..n` grupo obligatorio, `0..1`/`0..n` grupo opcional, vacío opcional. **Nota** `solo Excel` = el campo no está en el esquema JSON; `oblig. distinta` = Excel y esquema no coinciden.',
  );
  L.push('', '## Cabecera del cuaderno (por explotación)', '', '| Campo | Oblig. | Tipo | Formato | Descripción | Observaciones |', '|---|---|---|---|---|---|');
  for (const n of t.filter((x) => x.depth === 1 && !x.group)) {
    L.push(`| ${n.name} | ${n.occ} | ${esc(n.type)} | ${esc(n.format)} | ${esc(n.desc)} | ${esc(n.obs)} |`);
  }
  for (const s of t.filter((n) => n.depth === 2)) {
    const hijos = t.filter((n) => n.path.startsWith(s.path + '.'));
    const hojas = hijos.filter((n) => !n.group);
    const titulo = s.path
      .replace('CUADERNO.', '')
      .replace('ActividadesExplotacion.', 'Actividades › ')
      .replace('DatosExplotacion.', 'Datos de explotación › ');
    L.push('', `## ${titulo}`, '');
    L.push(
      `${esc(s.desc)}${s.obs ? ' — ' + esc(s.obs) : ''} Ocurrencia: \`${s.occ}\`. Campos: ${hojas.length}, obligatorios: ${hojas.filter((n) => n.occ === '*').length}.`,
      '',
    );
    L.push('| Campo | Oblig. | Tipo | Formato | Descripción | Observaciones | Nota |', '|---|---|---|---|---|---|---|');
    for (const n of hijos) {
      const rel = n.path.slice(s.path.length + 1);
      const notas = [soloExcel.has(n.path) ? 'solo Excel' : '', oblDistinta.has(n.path) ? 'oblig. distinta (' + oblDistinta.get(n.path) + ')' : '']
        .filter(Boolean)
        .join('; ');
      L.push(`| ${n.group ? '**' + rel + '**' : rel} | ${n.occ} | ${esc(n.type)} | ${esc(n.format)} | ${esc(n.desc)} | ${esc(n.obs)} | ${notas} |`);
    }
  }
  return L.join('\n') + '\n';
}

module.exports = { estructuraAMd };

if (require.main === module) {
  const [estructura, esquema, salida] = process.argv.slice(2);
  const md = estructuraAMd(JSON.parse(fs.readFileSync(estructura, 'utf8')), JSON.parse(fs.readFileSync(esquema, 'utf8')));
  fs.writeFileSync(salida, md);
}
