import { signal } from '@preact/signals';
import { useRef } from 'preact/hooks';
import { buildBackup, mergeRecords, parseBackup } from '../data/backup';
import { store } from '../data/store';
import { COLLECTIONS } from '../data/types';
import { dateOf, daysBetween, relativeDay } from '../lib/dates';
import { plural } from '../lib/format';
import { Button, Head } from '../ui/kit';
import { showToast, today } from '../ui/state';
import { installed, isIos, offline } from '../ui/device';

const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* the store already reports storage trouble */ } };
/** About this device only, so it is not part of the backup itself. */
export const lastBackup = signal<string | null>(read('ghar-backup'));
const firstUse = read('ghar-first') ?? (write('ghar-first', dateOf(new Date())), dateOf(new Date()));
const hasData = () => COLLECTIONS.some((c) => c !== 'clothTypes' && store.all(c).length > 0);
export const backupDue = () => hasData() && daysBetween(lastBackup.value ?? firstUse, today.value) >= 30;

export async function saveBackup() {
  const text = buildBackup(store.everything(), Date.now()), name = `ghar-backup-${today.value}.json`;
  const file = new File([text], name, { type: 'application/json' });
  const done = () => { lastBackup.value = today.value; write('ghar-backup', today.value); showToast('Backup saved'); };
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); done(); return; }
    catch (e) { if ((e as Error).name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
  done();
}
export async function loadBackup(file: File) {
  const r = parseBackup(await file.text());
  if (!r.ok) { showToast(r.message, undefined, 0); return; }
  const m = mergeRecords(store.everything(), r.records);
  store.importRecords(m.changed);
  const parts = [m.added && `${plural(m.added, 'entry', 'entries')} added`, m.updated && `${m.updated} updated`, m.removed && `${m.removed} removed`].filter(Boolean);
  showToast(parts.length ? `Merged: ${parts.join(', ')}` : 'Already up to date. Nothing in the file was newer.', undefined, 0);
}

export function BackupScreen() {
  const input = useRef<HTMLInputElement>(null);
  return <>
    <Head title="Backup and devices" />
    <section class="prose"><h2>Save a backup</h2>
      <p>Everything lives only on this device. If it is lost and there is no backup, the data is gone.{' '}
        {lastBackup.value ? `Last backup: ${relativeDay(lastBackup.value, today.value)}.` : 'No backup saved from this device yet.'}</p>
      <Button kind="main" onClick={saveBackup}>Save backup</Button></section>
    <section class="prose"><h2>Match your iPhone and computer</h2>
      <p>Save a backup on one, send it to the other by AirDrop, WhatsApp or email, and load it there. Both sides are merged, so nothing you added on either is lost. Then do the same the other way.</p>
      <p>If the same entry was changed on both, the later change is kept.</p>
      <Button onClick={() => input.current?.click()}>Load a backup file</Button>
      <input ref={input} type="file" hidden data-testid="backup-file" onChange={async (e) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (f) await loadBackup(f); }} /></section>
    <section class="prose"><h2>Using it without internet</h2>
      <p>{offline.value === 'file' ? 'This copy runs from a file on your computer, so it never needs the internet.' : offline.value === 'ready' ? 'Ready. Ghar opens on this device with no internet.' : offline.value === 'waiting' ? 'Getting ready. Keep the app open for a moment.' : 'This browser cannot keep Ghar for offline use.'}</p>
      {!installed && isIos && <InstallSteps />}
      <p>Ghar cannot send alerts while it is closed. Open it to see what is due.</p></section>
  </>;
}
export const InstallSteps = () => <><p>On iPhone, add Ghar to your home screen before you enter anything. The home screen app and the Safari page keep separate data.</p>
  <ol class="steps"><li>Tap the Share button in Safari.</li><li>Choose Add to Home Screen, then Add.</li><li>Open Ghar from its new icon and use it there.</li></ol></>;
