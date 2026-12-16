const formNames: Record<string, string[]> = {
  '01': ['茸芽', '金鳞', '花藤', '叶翼', '玉枝', '金冠'],
  '02': ['日种', '花瓣', '八芒', '火翼', '日轮', '日冕'],
  '03': ['月芽', '晶簇', '星角', '新月', '月相', '冰冠'],
  '04': ['云铃', '彩坠', '星铃', '云翼', '虹冠', '虹瀑'],
  '05': ['红蔷', '冠饰', '藤纹', '花冠', '花窗', '花翼'],
  '06': ['琴弦', '星坠', '晶羽', '单环', '双环', '天球'],
  '07': ['铜翎', '紫晶', '冰羽', '银翼', '极光', '金冠'],
  '08': ['青竹', '翠叶', '碧玉', '新篁', '金环', '鎏金'],
  '09': ['霜银', '蓝月', '星澜', '紫曜', '碧潮', '金冕'],
  '10': ['初航', '红巾', '风镜', '蓝隼', '翠羽', '金翼'],
  '11': ['薪火', '银卷', '碧心', '流云', '翡翠', '金焰'],
  '12': ['桃豚', '星鳍', '独角', '糖霜', '虹礼', '金禧'],
  '13': ['青莲', '兰釉', '汐鳞', '紫龙', '锦鲤', '描金'],
  '14': ['银芒', '蓝晶', '蝶翼', '天羽', '翠叶', '金辉'],
  '15': ['红果', '雏菊', '樱桃', '莓露', '丰饶', '金穗'],
  '16': ['青羽', '翠岚', '冰月', '蓝翎', '碧玉', '金凰'],
  '17': ['紫星', '雾月', '蝶灯', '星漏', '夜航', '金彗'],
  '18': ['赤陶', '铜扣', '碧釉', '紫焰', '流火', '金印'],
};
export const steps = ['初始', '+5', '+9', '+12', '进阶一', '进阶二', '进阶三'];

// Second ascension adds an echo while keeping the first ascension sprite.
const frames = [1, 2, 3, 4, 5, 5, 6];
export const artIndex = (step: number) => frames[step] ?? 1;
export const formName = (id: string, step: number) => formNames[id]?.[artIndex(step)-1] ?? steps[step];
export const weaponKey = (id: string, step: number) => id + '-0' + artIndex(step);
export const mainArt = (id: string, step: number, vfx = false) =>
  (vfx ? 'vfx/' : 'weapon/') + weaponKey(id, step);
