// Feedback page: a short form whose answers go to the form service in feedback-config.js.
// Only the fields below are sent: no subreddit history, no saved reads, nothing from other pages.
import { FEEDBACK_ENDPOINT, FEEDBACK_SERVICE } from './feedback-config.js';
import { initTheme } from './theme.js';

export const TOPICS = {
  times: 'Did the suggested times work for you?',
  rules: 'Subreddit rules that change when to post',
  preload: 'A subreddit to load instantly every day',
  other: 'Something else',
};
export const OUTCOMES = { better: 'Better than usual', same: 'About the same', worse: 'Worse than usual' };
export const MAX_MESSAGE = 2000;

/**
 * Check the form's values and build what is sent. Returns { submission } or { error }.
 * `website` is a hidden field people never see; anything in it means a bot filled the form.
 */
export function buildSubmission({ topic, subreddit = '', outcome = '', message = '', website = '' }) {
  if (!TOPICS[topic]) return { error: 'Choose what your feedback is about.' };
  const sub = subreddit.trim().replace(/^\/?r\//i, '');
  if (sub && !/^[A-Za-z0-9_]{2,21}$/.test(sub)) return { error: 'Subreddit names are 2-21 letters, numbers or underscores.' };
  if ((topic === 'preload' || topic === 'rules') && !sub) return { error: 'Add the subreddit this is about.' };
  if (topic === 'times' && !OUTCOMES[outcome]) return { error: 'Say how your posts did at the suggested times.' };
  const text = message.trim();
  if (topic !== 'times' && topic !== 'preload' && !text) return { error: 'Write a few words so we know what to change.' };
  if (text.length > MAX_MESSAGE) return { error: `Keep it under ${MAX_MESSAGE.toLocaleString()} characters.` };
  const submission = { topic: TOPICS[topic] };
  if (sub) submission.subreddit = `r/${sub}`;
  if (topic === 'times') submission.outcome = OUTCOMES[outcome];
  if (text) submission.message = text;
  // Formspree's spam trap: submissions with _gotcha filled in are dropped silently.
  if (website) submission._gotcha = website;
  return { submission };
}

if (typeof document !== 'undefined' && document.getElementById('feedback-form')) {
  initTheme();
  const form = document.getElementById('feedback-form');
  const error = document.getElementById('feedback-error');
  const done = document.getElementById('feedback-done');
  const send = document.getElementById('feedback-send');
  const service = document.getElementById('feedback-service');
  service.textContent = FEEDBACK_SERVICE.name;
  service.href = FEEDBACK_SERVICE.privacyUrl;

  const params = new URLSearchParams(location.search);
  if (TOPICS[params.get('topic')]) form.elements.topic.value = params.get('topic');
  if (/^[A-Za-z0-9_]{2,21}$/.test(params.get('sub') || '')) form.elements.subreddit.value = params.get('sub');

  // Show the outcome question only for "did the times work".
  const syncTopic = () => {
    const topic = form.elements.topic.value;
    document.getElementById('feedback-outcome').hidden = topic !== 'times';
    const optional = topic === 'times' || topic === 'preload';
    document.getElementById('feedback-message-label').textContent = optional ? 'Anything else (optional)' : 'Your feedback';
  };
  form.addEventListener('change', syncTopic);
  syncTopic();

  if (!FEEDBACK_ENDPOINT) {
    send.disabled = true;
    error.hidden = false;
    error.textContent = 'Feedback isn’t open yet. Check back soon.';
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!FEEDBACK_ENDPOINT) return;
    const values = Object.fromEntries(new FormData(form));
    const { submission, error: problem } = buildSubmission(values);
    error.hidden = !problem;
    if (problem) { error.textContent = problem; return; }
    send.disabled = true;
    send.textContent = 'Sending…';
    try {
      const res = await fetch(FEEDBACK_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(submission),
      });
      if (!res.ok) throw new Error(String(res.status));
      form.hidden = true;
      done.hidden = false;
      done.focus();
    } catch {
      error.hidden = false;
      error.textContent = 'Your feedback didn’t go through. Check your connection and try again; nothing was saved.';
      send.disabled = false;
      send.textContent = 'Send feedback';
    }
  });
}
