import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createCanvas} from '@napi-rs/canvas';
import {starterLook} from '../assets/scripts/online/look';
import {keysFor} from '../web/avatar-render';
import {artwork} from '../web/avatar-art';
import {drawProneArm,pronePose} from '../web/prone';

// Mini-game Canvas2D does not guarantee a Path2D constructor or a document.
test('the crawling player can draw moving limbs on a native canvas without DOM Path2D',()=>{
  const canvas=createCanvas(500,460);
  const ctx=canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
  const look=starterLook('male');
  const sample=(walk:number)=>{
    ctx.clearRect(0,0,500,460);
    drawProneArm(ctx,look,pronePose(150,walk,0,0,0,0,0),true);
    return canvas.toBuffer('image/png');
  };
  assert.notDeepEqual(sample(0),sample(.27));
});

test('the current starter appearance includes the remote skeleton atlas in both poses',async()=>{
  for(const gender of ['male','female'] as const)for(const pose of ['stand','prone'] as const) {
    const look=starterLook(gender);
    assert.ok(keysFor(artwork(look,pose),look,pose).has('starter-2d-'+gender));
  }
});

test('the four companions wave without a DOM or Path2D',async()=>{
  const {drawFriends}=await import('../web/summer-party');
  const target=createCanvas(800,560), source=createCanvas(1254,1254);
  const c=source.getContext('2d');
  c.fillRect(0,0,1254,1254);
  const ctx=target.getContext('2d') as unknown as CanvasRenderingContext2D;
  drawFriends(ctx,source as unknown as CanvasImageSource,0);
  const idle=target.toBuffer('image/png');
  drawFriends(ctx,source as unknown as CanvasImageSource,980);
  assert.notDeepEqual(target.toBuffer('image/png'),idle);
});

test('the shared renderer does not request missing layers for empty outfit slots',async()=>{
  const {costumeSlots,fitting}=await import('../web/wardrobe-art');
  for(const gender of ['male','female'] as const)for(const pose of ['stand','prone'] as const){
    const look=starterLook(gender),fit=fitting(look,pose);
    assert.ok(fit);
    const requested=new Set<string>();
    costumeSlots(fit,look,pose,key=>{requested.add(key);return undefined;});
    assert.ok(!requested.has('silk-'),'empty wardrobe slot requested silk-.webp');
  }
});
