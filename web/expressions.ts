// Degrees relative to the resting joints. Positive rotations are counterclockwise.
const poses = {
  male: { stride:'出发', stretch:'展臂', cheer:'加油' },
  female: { coy:'歪头', ballet:'起舞', joy:'欢呼' },
} as const;
export type Stance = keyof typeof poses.male | keyof typeof poses.female;
export const gestures = (gender:'male'|'female'|null) => ({
  wave:'打招呼', ...poses[gender ?? 'female'], idle:'还原',
});

export function stance(action:string|undefined, time:number) {
  const sway=Math.sin(time/365);
  switch(action) {
    case 'stride': return { tilt:-6, left:-15, right:78+4*sway, kick:13 };
    case 'stretch': return { tilt:6, left:-68, right:64, kick:5 };
    case 'cheer': return { tilt:7, left:-99-6*sway, right:12, kick:2 };
    case 'coy': return { tilt:-13, left:23, right:-21, kick:-13 };
    case 'ballet': return { tilt:9, left:-55, right:91+6*sway, kick:42 };
    case 'joy': return { tilt:-4, left:-87-6*sway, right:88+6*sway, kick:19 };
  }
}
