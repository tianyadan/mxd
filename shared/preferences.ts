// Local presentation preferences never participate in simulation or account snapshots.
export type Quality = 'low' | 'medium' | 'high';
export interface Preferences {
  quality: Quality; fps: 30 | 60; monitor: boolean; volume: number; alerts: number;
  assist: boolean | null; countdown: boolean; turn: boolean; warning: boolean;
  trails: boolean; petals: boolean; notifications: boolean;
}
const defaults: Preferences = {
  quality:'high', fps:60, monitor:false, volume:80, alerts:80, assist:null,
  countdown:true, turn:true, warning:true, trails:true, petals:true, notifications:false,
};
export const preferencesKey = 'mosslight.settings.v1';
export function parseSettings(raw: string | null): Preferences {
  const next = { ...defaults };
  try {
    const data = JSON.parse(raw || '{}');
    for (const k of Object.keys(defaults) as (keyof Preferences)[]) {
      const v = data?.[k];
      if (k === 'quality' ? ['low','medium','high'].includes(v) :
        k === 'fps' ? v === 30 || v === 60 :
        k === 'volume' || k === 'alerts' ? Number.isInteger(v) && v >= 0 && v <= 100 :
        typeof v === 'boolean') Object.assign(next, { [k]: v });
    }
  } catch { /* Ignore corrupt or inaccessible device storage. */ }
  return next;
}
export const prefs = { ...defaults };
