import { build } from 'esbuild';
import { mkdir, cp, mkdtemp, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Never overwrite a live camp's data directory on an upgrade.
const root = fileURLToPath(new URL('../', import.meta.url));
export async function packageCamp(out, split=false) {
  const result = await build({
    absWorkingDir: root,
    tsconfig: 'tsconfig.check.json',
    entryPoints: { server: 'server/main.ts', backup: 'server/backup.ts' },
    outdir: out,
    bundle: true,
    platform: 'node',
    target: 'node24',
    format: 'esm',
    outExtension: { '.js': '.mjs' },
    banner: { js: "import { createRequire } from 'node:module'; const require=createRequire(import.meta.url);" },
    external: ['bufferutil', 'utf-8-validate'],
    metafile: true,
  });
  await cp(path.join(root, 'dist'), path.join(out, 'dist'), {
    recursive: true,
    filter: (source) => (!split || source !== path.join(root,'dist/game-art')) &&
      !(path.dirname(source)===path.join(root,'dist')&&source.endsWith('.css')) &&
      !source.endsWith('entrance.webp') && !source.endsWith('.map') && !source.includes('.tmp'),
  });
  await cp(path.join(root, split?'docs/dual-client.md':'docs/camp.md'), path.join(out, 'README.md'));
  await cp(path.join(root, 'LICENSE'), path.join(out, 'LICENSE'));
  const packages = new Set(
    Object.keys(result.metafile.inputs)
      .map((name) => name.match(/node_modules\/([^/]+)/)?.[1])
      .filter(Boolean),
  );
  for (const name of [...packages, 'qrcode', 'dijkstrajs']) {
    await cp(
      path.join(
        root,
        'node_modules',
        name,
        name === 'qrcode' ? 'license' : name === 'dijkstrajs' ? 'LICENSE.md' : 'LICENSE',
      ),
      path.join(out, 'licenses', name + '.txt'),
    );
  }
  await cp(path.join(root,'node_modules/@esotericsoftware/spine-core/LICENSE'), path.join(out,'licenses/spine-core.txt'));
  await writeFile(path.join(out, 'start.sh'), '#!/bin/sh\nset -eu\ncd "$(dirname "$0")"\n'+(split?'export HOST="${HOST:-127.0.0.1}" PORT="${PORT:-18081}"\n':'')+'exec node server.mjs\n', {
    mode: 0o755,
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await mkdir(path.join(root, 'build'), { recursive: true });
  const out = await mkdtemp(path.join(root, 'build', 'Star-Prologue-'));
  await packageCamp(out);
  console.log('独立开服目录', out);
}
