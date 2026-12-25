import { render } from 'preact';
import './styles.css';
import { App } from './app';
import { store } from './data/store';
import { COLLECTIONS } from './data/types';
import { offline } from './ui/device';
import { showToast, startClock } from './ui/state';

async function start() {
  startClock(); // before the wait, so a tap on a link while loading is not lost
  await store.open();
  render(<App />, document.getElementById('app')!);
  // Asks the browser not to clear this data when space runs low. Only once there is some, as Firefox shows a question.
  if (COLLECTIONS.some((c) => store.all(c).length)) navigator.storage?.persist?.().catch(() => {});
  if (offline.value === 'waiting' && import.meta.env.PROD) registerWorker();
}

async function registerWorker() {
  const sw = navigator.serviceWorker;
  try {
    const hadOne = !!sw.controller;
    const reg = await sw.register('./sw.js', { updateViaCache: 'none' });
    sw.ready.then(() => { offline.value = 'ready'; });
    const offer = (w: ServiceWorker | null) => w && hadOne && showToast('A new version of Ghar is ready.', { label: 'Update', run: () => w.postMessage('activate') }, 0);
    offer(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') offer(w); }); });
    if (hadOne) sw.addEventListener('controllerchange', () => location.reload(), { once: true });
    addEventListener('visibilitychange', () => { if (!document.hidden && navigator.onLine) reg.update().catch(() => {}); });
  } catch { offline.value = 'no'; }
}
start();
