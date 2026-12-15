import {preferencesKey as key,parseSettings,prefs,type Preferences} from '../shared/preferences';
export {parseSettings,prefs,type Preferences,type Quality} from '../shared/preferences';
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
