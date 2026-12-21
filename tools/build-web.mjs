import { buildWardrobe } from './starter-2d/wardrobe.mjs';
import { buildStarters } from './starter-2d/build.mjs';
import { buildArt } from './build-art.mjs';
import { build } from 'esbuild';
import { cp, mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
export async function buildWeb() {
  const out = path.join(root, 'dist');
  await mkdir(out, { recursive: true });
  await buildArt();
  await buildStarters(out);
  await buildWardrobe(out);
  const license = path.join(root, 'node_modules/@esotericsoftware/spine-core/LICENSE');
  await build({
    entryPoints:[path.join(root,'web/starter-2d.ts')],
    outfile:path.join(out,'starter-2d/runtime.js'),
    tsconfig:path.join(root,'tsconfig.check.json'),
    banner:{js:'/*!\n'+await readFile(license,'utf8')+'*/'},
    bundle:true, format:'esm', target:'es2020', minify:true,
  });
  await build({
    entryPoints: [path.join(root, 'web/legacy.ts')],
    outfile: path.join(out, 'legacy.js'),
    tsconfig: path.join(root, 'tsconfig.check.json'),
    bundle: true,
    format: 'esm',
    target: 'es2020',
    logLevel: 'warning',
  });
  for (const name of ['legacy.html', 'game.css', 'inventory.css', 'orbs.css', 'training.css', 'cards.css', 'smith.css', 'pet-motion.css','guide.css', 'farm.css', 'farm-gacha.css', 'quests.css', 'battle.css','level.css','atlas.css','market.css','social.css','exchange.css','sky-garden.css','plaza.css','star.css','events.css','contest.css','coach.css','hall.css','hall-cup.svg','vip.css','horns.css','vip-card.svg'])
    await cp(path.join(root, 'web', name), path.join(out, name));
  await build({
    entryPoints: [path.join(root, 'web/main.ts')],
    outfile: path.join(out, 'game.js'),
    tsconfig: path.join(root, 'tsconfig.check.json'),
    bundle: true,
    format: 'esm',
    target: 'es2020',
    sourcemap: true,
    minify: false,
    logLevel: 'warning',
  });
  await cp(path.join(root,'web/admin'),path.join(out,'admin'),{recursive:true});
  await mkdir(path.join(out, 'character-studio'), { recursive: true });
  await build({
    entryPoints: [path.join(root, 'web/character-studio/main.ts')],
    outfile: path.join(out, 'character-studio/studio.js'),
    tsconfig: path.join(root, 'tsconfig.check.json'),
    bundle: true,
    format: 'esm',
    target: 'es2020',
    sourcemap: true,
    logLevel: 'warning',
  });
  await cp(path.join(root, 'web/character-studio/index.html'), path.join(out, 'character-studio/index.html'));
  await cp(path.join(root, 'web/character-studio/studio.css'), path.join(out, 'character-studio/studio.css'));
  await cp(path.join(root, 'web/index.html'), path.join(out, 'index.html'));
  await cp(path.join(root, 'assets/resources'), out, {
    recursive: true,
    filter: (source) => !source.endsWith('.meta'),
  });
  console.log('Web 构建完成：dist/');
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await buildWeb();
