import { changes, prefs, saveSettings } from './preferences';

let count = 0, last = 0, worst = 0, command = 0, reads = 0;
export function rendered(now: number) {
  if (!prefs.monitor) return;
  if (last) worst = Math.max(worst, now - last);
  last = now;
  count++;
}
export function measured(path: string, ms: number) {
  if (path === 'command') command = Math.round(ms);
  if (path === 'state') reads++;
}

export function installMeter(host: HTMLElement) {
  const panel = document.createElement('aside');
  panel.className = 'ms-meter';
  panel.innerHTML = '<b></b><span></span><small></small>';
  host.append(panel);
  let since = 0, timer = 0, probe = 0, probing = false, latency = '…';
  const recent: number[] = [];
  const reset = () => { since = performance.now(); count = last = worst = reads = 0; };
  const ping = async () => {
    if (probing || document.hidden || !prefs.monitor) return;
    probing = true;
    const abort = new AbortController();
    const timeout = setTimeout(() => abort.abort(), 3000);
    try {
      const start = performance.now();
      const res = await fetch('/api/ping', { cache:'no-store', signal: abort.signal });
      if (res.status !== 204) throw Error();
      const ms = Math.round(performance.now() - start);
      recent.push(ms);
      if (recent.length > 5) recent.shift();
      latency = ms + ' ms　均 ' + Math.round(recent.reduce((a,b) => a+b,0)/recent.length) + ' ms';
    } catch { latency = '超时'; }
    finally { clearTimeout(timeout); probing = false; }
  };
  const draw = () => {
    const now = performance.now(), elapsed = (now - since) / 1000;
    const canvas = host.querySelector<HTMLCanvasElement>('.mb-scene, .town canvas.town-life');
    panel.children[0]!.textContent = (count ? Math.round(count/elapsed) : '—') + ' FPS　最长帧 ' + (worst ? Math.round(worst) : '—') + ' ms';
    panel.children[1]!.textContent = '往返 ' + latency;
    panel.children[2]!.textContent = '指令 ' + (command || '—') + ' ms　同步 ' + Math.round(reads/elapsed) + '/s' +
      (canvas ? '　' + canvas.width + '×' + canvas.height : '');
    since = now; worst = count = reads = 0;
  };
  const toggle = () => {
    const on = prefs.monitor && !document.hidden;
    panel.hidden = !on;
    if (on === !!timer) return;
    if (on) {
      reset();
      panel.children[0]!.textContent = '采样中…';
      void ping();
      timer = window.setInterval(draw, 1000);
      probe = window.setInterval(ping, 3000);
    } else {
      clearInterval(timer); clearInterval(probe);
      timer = probe = 0;
    }
  };
  window.addEventListener('keydown', e => {
    if (e.code !== 'F3' || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    if (!e.repeat) saveSettings({monitor: !prefs.monitor});
  });
  document.addEventListener('visibilitychange', toggle);
  changes.addEventListener('change', toggle);
  toggle();
}
