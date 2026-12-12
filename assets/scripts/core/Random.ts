/** 可注入种子的随机源，便于重现 AI 偏差、录制战斗和以后验证服务端战斗结果。 */
export class Random {
  constructor(private seed = 20261212) {}
  next(): number {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }
}
