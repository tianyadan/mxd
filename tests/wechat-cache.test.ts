import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Artwork} from '../client/art';
import type {GameHost} from '../client/platform';

function fakePlatform(){
  const files=new Map<string,number>([['/user/settings.json',4]]);
  const downloads:string[]=[];
  let fail=false;
  const wx:Partial<GameHost>={
    env:{USER_DATA_PATH:'/user'},
    getFileSystemManager:()=>({
      readdirSync:()=>Array.from(files.keys(),path=>path.substring(6)),
      statSync:path=>({size:files.get(path)!,lastModifiedTime:0}),
      unlinkSync:path=>{files.delete(path);},
      renameSync:(src,dst)=>{files.set(dst,files.get(src)!);files.delete(src);},
      readFileSync:()=>{throw Error('unexpected JSON read');},
    }),
    downloadFile:o=>{
      downloads.push(o.url);files.set(o.filePath,17);
      queueMicrotask(()=>o.success({statusCode:fail?503:200}));
    },
    createImage:()=>{
      const image={width:20,height:20,onload:()=>{},set src(value:string){queueMicrotask(()=>this.onload());}};
      return image as unknown as HTMLImageElement;
    }
  };
  return {wx:wx as GameHost,files,downloads,fail:()=>fail=true};
}

test('mini game shares one cached file across identical assets, refreshes just changed content',async()=>{
  const {wx,downloads}=fakePlatform();
  const index={origin:'https://art.invalid',revision:'r1',files:{'a.webp':'a'.repeat(16),'b.webp':'a'.repeat(16)}};
  await new Artwork(wx,index).prepare(['a','b']);
  assert.equal(downloads.length,1);
  index.files['a.webp']='b'.repeat(16);index.revision='r2';
  await new Artwork(wx,index).prepare(['a','b']);
  assert.deepEqual(downloads,['https://art.invalid/game-art/a.aaaaaaaaaaaaaaaa.webp',
    'https://art.invalid/game-art/a.bbbbbbbbbbbbbbbb.webp']);
});

test('an unsuccessful download leaves no error page in the next launch cache',async()=>{
  const {wx,fail,files}=fakePlatform();
  fail();
  await new Artwork(wx,{origin:'https://art.invalid',revision:'r1',files:{'a.webp':'a'.repeat(16)}}).prepare(['a']);
  assert.deepEqual([...files.keys()],['/user/settings.json']);
});
