import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { buildStarters } from './build.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const output=path.resolve(process.argv[2]||'build/starter-2d');
await buildStarters(output,true);
const lib=await build({
  entryPoints:[path.join(root,'tools/starter-2d/preview.ts')],
  tsconfig:path.join(root,'tsconfig.check.json'), bundle:true, write:false, minify:true, format:'iife',target:'es2020',
});
const html=await readFile(new URL('preview.html',import.meta.url),'utf8');
const license=await readFile(path.join(root,'node_modules/@esotericsoftware/spine-core/LICENSE'),'utf8');
const data=[];
for (const name of ['male','female']) {
  const part=path.join(output,name,name);
  data.push({
    atlas:await readFile(part+'.atlas','utf8'),
    skeleton:JSON.parse(await readFile(part+'.json','utf8')),
    image:'data:image/png;base64,'+(await readFile(part+'.png')).toString('base64'),
  });
}
const code=lib.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const file=html.replace('<!-- pack -->',()=>'<script id="art" type="application/json">'+JSON.stringify(data)+
  '</script>\n<script>/*!\n'+license+'*/\n'+code+'</script>');
await writeFile(path.join(output,'Mosslight-2D.html'),file);
await writeFile(path.join(output,'Spine-LICENSE.txt'),license);
await writeFile(path.join(output,'README.md'),await readFile(path.join(root,'docs/starter-2d.md')));
console.log(output);
