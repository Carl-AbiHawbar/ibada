// The Meta and TikTok base codes as one inline script. It is part of the page's HTML, so a visit is counted
// as soon as the page arrives: started from our bundle instead, a phone on weak data had to download the whole
// app first, and ad clicks that left before that were never counted as landings.

import { createHash } from 'node:crypto';

export type PixelIds = { metaId: string | null; tiktokId: string | null };

const META_SCRIPT = 'https://connect.facebook.net/en_US/fbevents.js';
const TIKTOK_SCRIPT = 'https://analytics.tiktok.com/i18n/pixel/events.js';
const TIKTOK_METHODS = [
  'page', 'track', 'identify', 'instances', 'debug', 'on', 'off', 'once', 'ready', 'alias', 'group',
  'enableCookie', 'disableCookie', 'holdConsent', 'revokeConsent', 'grantConsent',
]; // prettier-ignore

// Kept to old JavaScript (var, function) so older phones and in-app browsers run it too.
const ADD_SCRIPT = 'function add(u){var s=document.createElement("script");s.async=true;s.src=u;document.head.appendChild(s)}';

/** Meta's base code: the fbq queue, fbevents.js, then init and the first PageView. */
const meta = (id: string) =>
  'if(!window.fbq){var n=window.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};' +
  'if(!window._fbq)window._fbq=n;n.push=n;n.loaded=true;n.version="2.0";n.queue=[];' +
  `add(${JSON.stringify(META_SCRIPT)})}` +
  `window.fbq("init",${JSON.stringify(id)});window.fbq("track","PageView");`;

/** TikTok's base code: every method queues its call until events.js takes over, then the first page view. */
const tiktok = (id: string) => {
  const pixel = JSON.stringify(id);
  return (
    'window.TiktokAnalyticsObject="ttq";var t=window.ttq=window.ttq||[];' +
    `var m=${JSON.stringify(TIKTOK_METHODS)};` +
    'function defer(q){m.forEach(function(k){q[k]=function(){q.push([k].concat(Array.prototype.slice.call(arguments)))}})}' +
    'defer(t);t.instance=function(i){var q=t._i[i]||[];defer(q);return q};' +
    `t._i=t._i||{};t._i[${pixel}]=[];t._i[${pixel}]._u=${JSON.stringify(TIKTOK_SCRIPT)};` +
    `t._t=t._t||{};t._t[${pixel}]=+new Date;t._o=t._o||{};t._o[${pixel}]={};` +
    `add(${JSON.stringify(`${TIKTOK_SCRIPT}?sdkid=${id}&lib=ttq`)});t.page();`
  );
};

/** The script text for the pixels that are switched on, or null when both are off. */
export function pixelLoaderScript({ metaId, tiktokId }: PixelIds): string | null {
  if (!metaId && !tiktokId) return null;
  // One pixel failing must not stop the other.
  const guarded = (code: string) => `try{${code}}catch(e){}`;
  return `(function(){${ADD_SCRIPT}${metaId ? guarded(meta(metaId)) : ''}${tiktokId ? guarded(tiktok(tiktokId)) : ''}})()`;
}

/** The Content-Security-Policy source that allows exactly this inline script. */
export const scriptHash = (code: string) => `sha256-${createHash('sha256').update(code, 'utf8').digest('base64')}`;
