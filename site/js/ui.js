// Small DOM and formatting helpers shared by the analyzer and the planner.
import { FEEDBACK_ENDPOINT } from './feedback-config.js';

/** Link to the feedback page, or null while feedback isn't open (no endpoint configured). */
export function feedbackHref({ topic, sub } = {}) {
  if (!FEEDBACK_ENDPOINT) return null;
  const q = new URLSearchParams();
  if (topic) q.set('topic', topic);
  if (sub) q.set('sub', sub);
  return `feedback.html${q.size ? `?${q}` : ''}`;
}

/** Add "Send feedback" to the footer's links once feedback is open. */
export function setupFeedbackLink() {
  const href = feedbackHref();
  const links = document.querySelector('.site-footer a[href="method.html"]')?.parentElement;
  if (!href || !links) return;
  links.append('\u2003', h('a', { href }, 'Send feedback'));
}

export const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
export const hour12 = !['h23', 'h24'].includes(new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hourCycle);

/**
 * The footer's "Forget saved subreddits" button ([data-forget-reads]). It stays hidden while this
 * browser has nothing saved, names how many subreddits are saved, and confirms once they are gone.
 */
export async function setupForgetButton({ count, forget }) {
  const button = document.querySelector('[data-forget-reads]');
  const status = document.querySelector('[data-forget-status]');
  if (!button) return;
  const n = await count();
  button.hidden = n === 0;
  button.textContent = `Forget the ${n === 1 ? 'subreddit' : `${n} subreddits`} saved in this browser`;
  button.onclick = async () => {
    button.disabled = true;
    const gone = await forget();
    button.hidden = true;
    if (status) {
      status.hidden = false;
      status.textContent = `Forgot ${gone === 1 ? '1 saved subreddit' : `${gone} saved subreddits`}. This browser no longer keeps a list of them.`;
    }
  };
}

/** Tiny DOM builder. Text only, never innerHTML with data. */
export function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k === 'style') node.style.cssText = v;
    // Links come from third-party servers; only let web, relative and blob links through.
    else if (k === 'href' && !/^(https?:|blob:|[./#]|[\w-]+\.html)/i.test(String(v))) continue;
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) node.append(c instanceof Node ? c : String(c));
  return node;
}

/** Every IANA time zone the browser knows, with UTC and the visitor's own zone guaranteed. */
export function timeZones() {
  let zones = [];
  try { zones = Intl.supportedValuesOf('timeZone'); } catch { zones = []; }
  if (!zones.includes(localZone)) zones.unshift(localZone);
  if (!zones.includes('UTC')) zones.unshift('UTC');
  return zones;
}

export function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** What to tell people when a subreddit's data ends because the Reddit archive stopped collecting. */
export function archiveStoppedNote(stopped, now = Date.now()) {
  const day = new Date(stopped).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
  return `The Reddit archive Tidewatch reads from stopped collecting new posts on ${day}, so these results use posts from before then. ${now - stopped < 90 * 86_400_000
    // Measured up to about six weeks apart (scripts/check-staleness.mjs), so not claimed for longer.
    ? "A subreddit's best hours change slowly, so they are still a good guide."
    : `That is about ${Math.round((now - stopped) / (30.44 * 86_400_000))} months ago, so treat them as a rough guide.`}`;
}
