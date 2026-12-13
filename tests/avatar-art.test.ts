import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changePart, pieces, presetLook } from '../assets/scripts/online/look';
import { outfits } from '../assets/scripts/online/progression-data';
import { artwork, pieceIcon, type Joint, type Pose } from '../web/avatar-art';

function flatten(node: Joint): string {
  return node.art ?? node.children?.map(flatten).join('') ?? '';
}

test('六套造型的头像、站姿、趴姿使用同一套可独立染色的前后发和帽饰', () => {
  const all = new Set<string>();
  for (const { id } of outfits) {
    const look = presetLook(id);
    for (const { id: hairColor } of outfits) {
      for (const pose of ['face', 'stand', 'prone'] as Pose[]) {
        const body = flatten(artwork({ ...look, hairColor }, pose).parts);
        for (const key of [`bangs-${id}-${hairColor}`, `rear-${id}-${hairColor}`, `hats-${id}`]) {
          assert.ok(body.includes('/game-art/doll/' + key + '.webp'), key + ' ' + pose);
          all.add(key);
        }
        assert.doesNotMatch(body, /NaN|undefined/);
      }
    }
    const hidden = flatten(artwork({ ...look, hideHat: true }, 'face').parts);
    assert.doesNotMatch(hidden, /doll\/hats-/);
    assert.match(hidden, /doll\/bangs-/);
  }
  assert.equal(all.size, outfits.length * (2 * outfits.length + 1));
});

test('连衣裙替换上下装，切换下装后恢复上衣，部件图标独立可绘制', () => {
  const dress = presetLook('04');
  const body = flatten(artwork(dress, 'stand').parts);
  assert.match(body, /clothing-04/);
  assert.doesNotMatch(body, /clothing-01/);
  const separated = flatten(artwork(changePart(dress, 'bottom', '03'), 'stand').parts);
  assert.match(separated, /clothing-01/);
  assert.match(separated, /clothing-03/);
  assert.doesNotMatch(separated, /clothing-04/);
  for (const { part, id, key } of pieces) {
    const svg = pieceIcon(part, changePart(dress, part, id));
    assert.match(svg, /<\/defs>.+<\/svg>$/, key);
    assert.doesNotMatch(svg, /NaN|undefined/, key);
    for (const [, gradient] of svg.matchAll(/url\(#([^)]+)\)/g)) {
      assert.ok(svg.includes(`id="${gradient}"`), key + ' ' + gradient);
    }
  }
});
