import { build } from 'esbuild';
import { mkdir, cp, mkdtemp, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Never overwrite a live camp's data directory on an upgrade.
const root = fileURLToPath(new URL('../', import.meta.url));
await mkdir(path.join(root, 'build'), { recursive: true });
const out = await mkdtemp(path.join(root, 'build', 'Star-Prologue-'));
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
  filter: (source) => !source.endsWith('entrance.webp') && !source.endsWith('.map') && !source.includes('.tmp'),
});
await cp(path.join(root, 'docs/camp.md'), path.join(out, 'README.md'));
for (const arenaDoc of ['camp.md', 'hall.md', 'vip.md', 'events.md', 'discounts.md', 'first-journey.md', 'level-effects.md', 'orb-growth.md', 'quest-claims.md', 'weapon-growth.md',
  'crater-admin.md', 'craters.md', 'paper-plane.md', 'twilight.md', 'first-seed.md', 'dungeon-creation-spec.md', 'expedition.md', 'dungeon-rules.md',
  'game-design/field-items.md', 'game-design/arena-balance.md', 'game-design/duel-maps.md', 'game-design/training.md',
  'game-design/pets.md', 'game-design/pet-reference.md', 'game-design/cards.md', 'game-design/smith.md', 'game-design/pc-systems-reference.md', 'game-design/pve-balance.md']) {
  await cp(path.join(root, 'docs', arenaDoc), path.join(out, arenaDoc));
}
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
await writeFile(path.join(out, 'start.sh'), '#!/bin/sh\nset -eu\ncd "$(dirname "$0")"\nexec node server.mjs\n', {
  mode: 0o755,
});
console.log('独立开服目录', out);
