import { mkdir, writeFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const slots = [
  'BODY',
  'SKIN',
  'FACE',
  'HAIR_FRONT',
  'HAIR_BACK',
  'HAIR_SIDE',
  'HAIR_TOP',
  'EYE_LEFT',
  'EYE_RIGHT',
  'EYEBROW_LEFT',
  'EYEBROW_RIGHT',
  'MOUTH',
  'BLUSH',
  'HAT',
  'GLASSES',
  'EARRING_LEFT',
  'EARRING_RIGHT',
  'FACE_ACCESSORY',
  'TOP',
  'BOTTOM',
  'SKIRT',
  'SUIT',
  'SLEEVE_LEFT',
  'SLEEVE_RIGHT',
  'GLOVE_LEFT',
  'GLOVE_RIGHT',
  'SHOE_LEFT',
  'SHOE_RIGHT',
  'BACK_ACCESSORY',
  'WAIST_ACCESSORY',
  'HEAD_EFFECT',
  'BODY_EFFECT',
  'FOOT_EFFECT',
  'AURA',
];
const bones = [];
const bone = (id, parentId, x = 0, y = 0) =>
  bones.push({
    id,
    ...(parentId ? { parentId } : {}),
    x,
    y,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    visible: true,
  });
bone('root', null, 384, 860);
bone('pelvis', 'root', 0, -72);
bone('torso', 'pelvis', 0, -80);
bone('chest', 'torso', 0, -50);
bone('neck', 'chest', 0, -60);
bone('head', 'neck', 0, -134);
bone('face', 'head');
for (const id of ['hairFront', 'hairBack', 'hat', 'glasses']) bone(id, 'head', 0, -90);
for (const side of ['Left', 'Right']) {
  const sign = side === 'Left' ? -1 : 1;
  bone(`eye${side}`, 'face', sign * 63, 10);
  bone(`eyebrow${side}`, 'face', sign * 63, -40);
  bone(`ear${side}`, 'head', sign * 150, 0);
  bone(`arm${side}`, 'chest', sign * 85, 20);
  bone(`forearm${side}`, `arm${side}`, 0, 60);
  bone(`hand${side}`, `forearm${side}`, 0, 50);
  bone(`leg${side}`, 'pelvis', sign * 40, 10);
  bone(`calf${side}`, `leg${side}`, 0, 30);
  bone(`foot${side}`, `calf${side}`, 0, 30);
}
bone('mouth', 'face', 0, 90);
bone('back', 'chest', 0, 25);
const attachments = [
  { id: 'weapon', bone: 'handRight', x: 0, y: 0 },
  { id: 'hat', bone: 'hat', x: 0, y: 0 },
  { id: 'back', bone: 'back', x: 0, y: 0 },
  { id: 'ground', bone: 'root', x: 0, y: 0 },
];
const expressions = [
  'neutral',
  'smile',
  'happy',
  'angry',
  'sad',
  'cry',
  'hurt',
  'surprise',
  'wink',
  'sleepy',
  'victory',
  'defeat',
].map((id) => ({
  id,
  eyeOpen: ['hurt', 'sleepy', 'defeat'].includes(id) ? 0.45 : 1,
  eyebrow: id === 'angry' ? 12 : id === 'sad' || id === 'cry' ? -12 : 0,
  mouth: ['smile', 'happy', 'victory', 'wink'].includes(id)
    ? 'smile'
    : ['sad', 'cry', 'defeat'].includes(id)
      ? 'sad'
      : id === 'surprise'
        ? 'open'
        : 'neutral',
  blush: id === 'happy' ? 1 : 0.5,
}));
const files = {
  bodies: ['male', 'female'].map((bodyType) => ({
    id: `${bodyType}_default`,
    name: bodyType === 'male' ? '男性标准素体（兼容占位）' : '女性标准素体（兼容占位）',
    bodyType,
    skeletonId: 'standard',
    designWidth: 768,
    designHeight: 896,
    groundX: 384,
    groundY: 860,
    headRatio: 0.52,
    legacyScale: 4.5,
    defaultAppearance: ['chestnut', 'forest-beret', 'forest-ranger'],
  })),
  skeletons: [{ id: 'standard', bones, attachments }],
  slots: slots.map((id, index) => ({ id, zIndex: index * 10 })),
  layers: [
    {
      id: 'legacy-body',
      slot: 'BODY',
      resource: 'legacy:composite',
      bone: 'root',
      zIndex: 0,
      anchorX: 0,
      anchorY: 0,
    },
  ],
  hairstyles: [],
  eyes: [],
  outfits: [],
  accessories: [],
  expressions,
  sets: [
    {
      id: 'forest-traveler',
      name: '林间旅行者（现有散件组合）',
      items: ['chestnut', 'forest-beret', 'forest-ranger'],
      animations: { idle: 'idle_default', display: 'display_default' },
    },
    {
      id: 'moon-traveler',
      name: '月光旅行者（现有散件组合）',
      items: ['moon-twin', 'star-witch', 'moon-mage'],
      animations: { idle: 'idle_default', display: 'display_default' },
    },
  ],
  animations: [
    {
      id: 'idle_default',
      state: 'IDLE',
      duration: 3.2,
      loop: true,
      tracks: [
        {
          bone: 'root',
          property: 'scaleY',
          keys: [
            { time: 0, value: 1 },
            { time: 1.6, value: 1.012 },
            { time: 3.2, value: 1 },
          ],
        },
        {
          bone: 'head',
          property: 'rotation',
          keys: [
            { time: 0, value: -1 },
            { time: 1.6, value: 1 },
            { time: 3.2, value: -1 },
          ],
        },
      ],
    },
    {
      id: 'display_default',
      state: 'DISPLAY',
      duration: 1.5,
      loop: false,
      tracks: [
        {
          bone: 'head',
          property: 'rotation',
          keys: [
            { time: 0, value: 0 },
            { time: 0.5, value: -4 },
            { time: 1, value: 4 },
            { time: 1.5, value: 0 },
          ],
        },
      ],
    },
  ],
  compatibility: [
    {
      id: 'full-hat-hair',
      when: { equippedTags: ['full_hat'] },
      actions: [
        { type: 'hideSlot', slot: 'HAIR_TOP' },
        { type: 'useVariant', slot: 'HAIR_FRONT', variant: 'with_hat' },
      ],
    },
  ],
};
const directory = `${root}/assets/resources/character/config`;
await mkdir(directory, { recursive: true });
// 初始配置生成器只补缺失文件，后续编辑过的美术参数绝不覆盖。
for (const [name, data] of Object.entries(files)) {
  const filename = `${directory}/${name}.json`;
  try {
    await access(filename);
  } catch {
    await writeFile(filename, JSON.stringify(data, null, 2) + '\n');
  }
}
const manifest = {
  version: 1,
  files: Object.fromEntries(
    Object.keys(files).map((name) => [name, `character/config/${name}.json`]),
  ),
  assets: [{ id: 'legacy:composite', kind: 'legacy', width: 768, height: 896 }],
};
try {
  await access(`${directory}/manifest.json`);
} catch {
  await writeFile(`${directory}/manifest.json`, JSON.stringify(manifest, null, 2) + '\n');
}
for (const subdirectory of [
  'body/male',
  'body/female',
  'body/shared',
  'face/base',
  'face/eyes',
  'face/eyebrows',
  'face/mouth',
  'face/blush',
  'hair/front',
  'hair/back',
  'hair/side',
  'clothing/tops',
  'clothing/bottoms',
  'clothing/skirts',
  'clothing/sleeves',
  'clothing/shoes',
  'clothing/gloves',
  'clothing/suits',
  'accessories/hats',
  'accessories/glasses',
  'accessories/earrings',
  'accessories/face',
  'accessories/back',
  'accessories/waist',
  'effects/head',
  'effects/body',
  'effects/foot',
  'effects/aura',
  'animations/idle',
  'animations/walk',
  'animations/jump',
  'animations/hurt',
  'animations/victory',
  'skeletons',
  'atlases',
]) {
  const path = `${root}/assets/resources/character/${subdirectory}`;
  await mkdir(path, { recursive: true });
  await writeFile(`${path}/.gitkeep`, '');
}
console.log('人物配置与独立资源目录已准备；未生成美术贴图。');
