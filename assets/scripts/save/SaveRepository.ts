import { Progress, StoragePort } from '../types/GameTypes';
import { readCharacterAppearance } from '../character/integration/CharacterPersistence';
const SAVE_KEY = 'mosslight.progress.v1';
const fresh = (): Progress => ({ version: 1, pollen: 0, cleared: {}, settings: { reducedMotion: false, sound: false } });

/** 存储接口隔离 Web/Cocos/微信差异；写入失败保留会话内进度，并通过 UI 明确提示。 */
export class SaveRepository {
  progress: Progress = fresh();
  warning = '';
  constructor(private readonly storage: StoragePort) { this.load(); }
  private load(): void {
    try {
      const serialized = this.storage.getItem(SAVE_KEY);
      if (!serialized) return;
      const raw = JSON.parse(serialized) as Partial<Progress>;
      if (raw.version !== 1 || !Number.isSafeInteger(raw.pollen) || raw.pollen! < 0 || !raw.cleared || typeof raw.cleared !== 'object' || Array.isArray(raw.cleared)) throw new Error('Invalid save');
      const validCleared: Progress['cleared'] = {};
      for (const [id, clear] of Object.entries(raw.cleared)) {
        if (clear && Number.isInteger(clear.stars) && clear.stars >= 1 && clear.stars <= 3 && Number.isInteger(clear.bestRounds) && clear.bestRounds > 0) validCleared[id] = { stars: clear.stars, bestRounds: clear.bestRounds };
      }
      this.progress = { version: 1, pollen: raw.pollen!, cleared: validCleared,
        characterAppearance:readCharacterAppearance(raw.characterAppearance),
        settings: { reducedMotion: raw.settings?.reducedMotion === true, sound: false },
        loadout: raw.loadout && typeof raw.loadout === 'object' ? { hair: String(raw.loadout.hair ?? ''), hat: String(raw.loadout.hat ?? ''), clothes: String(raw.loadout.clothes ?? ''), weapon: String(raw.loadout.weapon ?? '') } : undefined };
    } catch { this.warning = '存档无法读取，已启用新进度；原始存档尚未覆盖。'; }
  }
  persist(progress: Progress): void {
    this.progress = progress;
    try { this.storage.setItem(SAVE_KEY, JSON.stringify(progress)); this.warning = ''; }
    catch { this.warning = '本地存储不可用，本次进度仅在当前会话有效。'; }
  }
}
