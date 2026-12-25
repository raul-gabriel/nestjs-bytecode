# bytecode.js

Convierte tu proyecto NestJS a bytecode con un solo comando.

## Instalar (una sola vez)

1. Copia `bytecode.js` junto a tu `package.json`.
2. Ejecuta:

```bash
npm install bytenode
```

3. En `package.json`, agrega esta línea dentro de `"scripts"`:

```json
"build:bytecode": "nest build && node bytecode.js && find dist \\( -name '*.d.ts' -o -name '*.map' \\) -delete",
```

## Usar

En `package.json`, dentro de `"scripts"`, agrega las dos líneas:

```json
"build:bytecode": "nest build && node bytecode.js && find dist \\( -name '*.d.ts' -o -name '*.map' \\) -delete",
"build:bytecode:ofuscado": "nest build && npx javascript-obfuscator dist --output dist --string-array true --string-array-encoding rc4 --string-array-threshold 1 && node bytecode.js && find dist \\( -name '*.d.ts' -o -name '*.map' \\) -delete",
```

Para usar uno u otro:

```bash
npm run build:bytecode            # solo bytecode
npm run build:bytecode:ofuscado   # ofuscado + bytecode
```

Arrancar (igual en los dos casos):

```bash
node dist/main.js
```

Eso es todo.

## Ten en cuenta

- Usa la misma versión de Node para compilar y arrancar.
- No pongas claves en el código: el bytecode no es cifrado.
- El comando usa `find`, para Linux y macOS.

## Proyectos sin NestJS

Solo JavaScript con `require` (tu código en `src/`, arranque en `index.js`):

```bash
node bytecode.js --dist src --out build --entry index.js
node build/index.js
```

## Ofuscar antes de compilar (opcional)

Con solo bytecode, los textos (strings) del código se pueden seguir leyendo con un comando como `strings archivo.jsc`. El comando `build:bytecode:ofuscado` (arriba) ofusca antes de compilar, para dificultar eso. Hace falta instalar la herramienta una sola vez:

```bash
npm install --save-dev javascript-obfuscator
```

Esto no hace que el código sea imposible de leer, solo más difícil. No reemplaza mantener las claves fuera del código (ver abajo).
