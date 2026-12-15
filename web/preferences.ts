// Local presentation preferences never participate in simulation or account snapshots.
export type Quality = 'low' | 'medium' | 'high';
export interface Preferences {
  quality: Quality; fps: 30 | 60; monitor: boolean; volume: number; music: number; alerts: number;
  assist: boolean | null; countdown: boolean; turn: boolean; warning: boolean;
  trails: boolean; petals: boolean; notifications: boolean;
}
const defaults: Preferences = {
  quality:'high', fps:60, monitor:false, volume:80, music:60, alerts:80, assist:null,
  countdown:true, turn:true, warning:true, trails:true, petals:true, notifications:false,
};
const key = 'mosslight.settings.v1';
export function parseSettings(raw: string | null): Preferences {
  const next = { ...defaults };
  try {
    const data = JSON.parse(raw || '{}');
    for (const k of Object.keys(defaults) as (keyof Preferences)[]) {
      const v = data?.[k];
      if (k === 'quality' ? ['low','medium','high'].includes(v) :
        k === 'fps' ? v === 30 || v === 60 :
        k === 'volume' || k === 'alerts' || k === 'music' ? Number.isInteger(v) && v >= 0 && v <= 100 :
        typeof v === 'boolean') Object.assign(next, { [k]: v });
    }
  } catch { /* Ignore corrupt or inaccessible device storage. */ }
  return next;
}
export const prefs = { ...defaults };
try { Object.assign(prefs,parseSettings(localStorage.getItem(key))); } catch { /* session only */ }
export const changes = new EventTarget();
export function saveSettings(patch: Partial<Preferences>) {
  Object.assign(prefs, patch);
  try { localStorage.setItem(key, JSON.stringify(prefs)); } catch { /* private browsing */ }
  changes.dispatchEvent(new Event('change'));
}
export const qualityScale = () => ({low:1, medium:1.5, high:2})[prefs.quality];
export const effectScale = () => ({low:.3, medium:.65, high:1})[prefs.quality];

// Keep the time remainder on e.g. 90 Hz or 120 Hz panels. Never advance the game clock here.
export class FrameGate {
  private next = 0;
  private cap = 0;
  due(now: number, fps = prefs.fps) {
    const span = 1000 / fps;
    if (fps !== this.cap || now > this.next + span) this.next = now;
    this.cap = fps;
    if (now + .6 < this.next) return false;
    this.next += span;
    return true;
  }
}
