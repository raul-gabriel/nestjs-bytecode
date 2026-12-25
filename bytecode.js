#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');

const HELP = `Uso: node bytecode.js [opciones]
  -d, --dist <dir>    carpeta compilada (por defecto: dist)
  -o, --out <dir>     escribe el resultado en otra carpeta, sin tocar dist
  -e, --entry <file>  entrada relativa a dist (por defecto: main.js o src/main.js)
  -n, --dry-run       muestra qué haría, sin cambiar nada
  -h, --help          muestra esta ayuda`;

function listJs(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === 'node_modules' ? [] : listJs(full);
    return e.isFile() && e.name.endsWith('.js') ? [full] : [];
  });
}

// El cargador avisa con claridad si Node no coincide con el usado al compilar
function loader(entry, shebang) {
  const built = { v8: process.versions.v8, arch: process.arch, platform: process.platform, node: process.version };
  return `${shebang}'use strict';
const built = ${JSON.stringify(built)};
if (process.versions.v8 !== built.v8 || process.arch !== built.arch || process.platform !== built.platform) {
  console.error('Compilado con Node ' + built.node + ' (' + built.platform + ' ' + built.arch + '), ejecutando con ' + process.version + ' (' + process.platform + ' ' + process.arch + '). Vuelve a compilar.');
  process.exit(1);
}
require('bytenode');
// Permite imports que terminan en .js cuando el archivo ahora es .jsc
const Module = require('node:module');
const resolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  try {
    return resolve.call(this, request, ...rest);
  } catch (err) {
    if (!/^[./]/.test(request) || !request.endsWith('.js')) throw err;
    return resolve.call(this, request.slice(0, -3) + '.jsc', ...rest);
  }
};
require('./${path.basename(entry, '.js')}.jsc');
`;
}

async function main() {
  const { values: o } = parseArgs({
    options: {
      dist: { type: 'string', short: 'd', default: 'dist' },
      out: { type: 'string', short: 'o' },
      entry: { type: 'string', short: 'e' },
      'dry-run': { type: 'boolean', short: 'n', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  if (o.help) return console.log(HELP);

  const dist = path.resolve(o.dist);
  if (!fs.existsSync(dist)) throw new Error(`No existe ${dist}. Compila primero (nest build).`);
  const entry = (o.entry ? [o.entry] : ['main.js', 'src/main.js'])
    .find((f) => fs.existsSync(path.join(dist, f)));
  if (!entry) throw new Error('No se encontró la entrada. Usa --entry.');

  const source = fs.readFileSync(path.join(dist, entry), 'utf8');
  if (source.includes("require('bytenode')")) {
    throw new Error('Esta carpeta ya está compilada. Ejecuta "nest build" otra vez.');
  }

  if (o['dry-run']) {
    listJs(dist).forEach((f) => console.log(path.relative(dist, f)));
    return console.log(`Entrada: ${entry}. No se cambió nada.`);
  }

  const bytenode = require('bytenode');
  let target = dist;
  if (o.out) {
    target = path.resolve(o.out);
    const inside = (a, b) => a === b || a.startsWith(b + path.sep);
    if (inside(target, dist) || inside(dist, target) || inside(process.cwd(), target)) {
      throw new Error('--out debe ser una carpeta aparte.');
    }
    if (fs.existsSync(target) && fs.readdirSync(target).length) {
      throw new Error(`${target} no está vacía. Bórrala o elige otra.`);
    }
    fs.cpSync(dist, target, { recursive: true });
  }

  // Primero compila todo; solo si no hay errores borra el código fuente
  const files = listJs(target);
  for (const file of files) {
    await bytenode.compileFile({ filename: file, output: file.replace(/\.js$/, '.jsc'), compileAsModule: true });
  }
  files.forEach((f) => { fs.rmSync(f); fs.rmSync(f + '.map', { force: true }); });

  const shebang = source.startsWith('#!') ? source.slice(0, source.indexOf('\n') + 1) : '';
  fs.writeFileSync(path.join(target, entry), loader(entry, shebang), { mode: 0o755 });
  console.log(`Listo: ${files.length} archivos compilados en ${target} (Node ${process.version})`);
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});
