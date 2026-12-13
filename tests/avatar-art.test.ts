import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changePart, pieces, presetLook, starterLook } from '../assets/scripts/online/look';
import { outfits } from '../assets/scripts/online/progression-data';
import { artwork, blinkFrame, pieceIcon, type Pose } from '../web/avatar-art';

test('初始造型和六套时装在头像、站姿、趴姿间保留染色与显隐', () => {
  const looks = [starterLook(), ...outfits.map(({id}) => presetLook(id))];
  for (const look of looks) {
    for (const { id } of outfits) {
      for (const pose of ['face', 'stand', 'prone'] as Pose[]) {
        const a = artwork({ ...look, hairColor:id, eyeColor:id, back:'05' }, pose);
        assert.equal(a.fringe, 'bangs-' + look.frontHair + '-' + id);
        assert.equal(a.rear, 'rear-' + look.backHair + '-' + id);
        assert.equal(a.eyes, 'eyes-' + look.eyes + '-' + id);
        assert.equal(a.hat, look.hat ? 'hats-' + look.hat : '');
        assert.equal(a.back, pose === 'face' ? '' : 'back-05');
        assert.doesNotMatch(JSON.stringify(a), /NaN|undefined/);
      }
    }
    const hidden = artwork({ ...look, hat:'01', back:'05', hideHat:true, hideBack:true }, 'stand');
    assert.equal(hidden.hat, '');
    assert.equal(hidden.back, '');
    assert.ok(hidden.fringe && hidden.rear);
  }
});

test('连衣裙遮盖上下装，切换下装恢复上衣，趴姿独立使用横向原画', () => {
  const dress = presetLook('04');
  for (const pose of ['stand','prone'] as const) {
    const body = artwork(dress, pose);
    const prefix = pose === 'stand' ? 'stand-' : 'low-';
    assert.equal(body.top, prefix + '04-01');
    assert.equal(body.bottom, body.top);
    const mixed = artwork({ ...changePart(dress, 'bottom', '03'), skin:'05', shoes:'00' }, pose);
    assert.equal(mixed.top, prefix + '01-05');
    assert.equal(mixed.bottom, prefix + '03-05');
    assert.equal(mixed.feet, prefix + '00-05');
  }
  for (const { part, id, key } of pieces) {
    const icon = pieceIcon(part, changePart(dress, part, id));
    assert.match(icon, /<img .*src="\/game-art\/.+\.webp"/, key);
    assert.doesNotMatch(icon, /NaN|undefined|<svg/, key);
  }
});

test('眨眼经过三张过渡帧后闭眼，睁眼反向播放', () => {
  const frames = artwork(starterLook(), 'face').eyelids;
  assert.deepEqual(frames.slice(0,4), ['blink-01-04','blink-02-04','blink-03-04','blink-04']);
  for (const preview of [true, false]) {
    const t = preview ? 720 : 3320;
    const step = preview ? 3 : 1;
    assert.deepEqual([-110,-90,-66,-40,0,40,66,90,110].map(d => blinkFrame(t+d*step,preview)),
      [0,1,2,3,4,3,2,1,0]);
  }
});
