// Convierte una hoja de un xlsx ya descomprimido en texto separado por tabuladores.
// Uso: node xlsx-a-tsv.js <dir_descomprimido> <hoja, p. ej. xl/worksheets/sheet5.xml> > ws.tsv
const fs = require('node:fs');
const path = require('node:path');

const decodificar = (s) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

const columna = (ref) => {
  let n = 0;
  for (const ch of ref.match(/^[A-Z]+/)[0]) n = n * 26 + ch.charCodeAt(0) - 64;
  return n - 1;
};

function textosCompartidos(dir) {
  const ruta = path.join(dir, 'xl/sharedStrings.xml');
  if (!fs.existsSync(ruta)) return [];
  const xml = fs.readFileSync(ruta, 'utf8');
  return [...xml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) =>
    decodificar([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((x) => x[1]).join('')),
  );
}

/** Devuelve las filas no vacías de la hoja como líneas TSV. */
function hojaATsv(dir, hoja) {
  const ss = textosCompartidos(dir);
  const xml = fs.readFileSync(path.join(dir, hoja), 'utf8');
  const lineas = [];
  for (const fila of xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const celdas = [];
    for (const c of fila[1].matchAll(/<c r="([A-Z]+\d+)"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const tipo = (c[2].match(/t="(\w+)"/) || [])[1];
      const dentro = c[3] || '';
      let v = (dentro.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
      if (tipo === 's' && v !== undefined) v = ss[+v];
      else if (tipo === 'inlineStr') v = decodificar((dentro.match(/<t[^>]*>([\s\S]*?)<\/t>/) || [])[1] || '');
      else if (v !== undefined) v = decodificar(v);
      celdas[columna(c[1])] = (v || '').replace(/\s+/g, ' ').trim();
    }
    if (celdas.some(Boolean)) lineas.push(Array.from(celdas, (x) => x || '').join('\t'));
  }
  return lineas.join('\n');
}

module.exports = { hojaATsv };

if (require.main === module) {
  const [dir, hoja] = process.argv.slice(2);
  process.stdout.write(hojaATsv(dir, hoja) + '\n');
}
