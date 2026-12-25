import { signal } from '@preact/signals';

export const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const installed = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
/** Whether the app can open with no internet on this device. */
export const offline = signal<'waiting' | 'ready' | 'file' | 'no'>(location.protocol === 'file:' ? 'file' : 'serviceWorker' in navigator ? 'waiting' : 'no');
