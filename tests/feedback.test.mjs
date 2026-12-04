import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSubmission } from '../site/js/feedback.js';

test('feedback sends only the fields the person filled in, in readable form', () => {
  const { submission } = buildSubmission({ topic: 'times', subreddit: 'r/GoneWildTrans', outcome: 'better', message: '  10 pm worked  ' });
  assert.deepEqual(submission, { topic: 'Did the suggested times work for you?', subreddit: 'r/GoneWildTrans', outcome: 'Better than usual', message: '10 pm worked' });
  const preload = buildSubmission({ topic: 'preload', subreddit: 'tspetite', outcome: 'worse' }).submission;
  assert.deepEqual(preload, { topic: 'A subreddit to load instantly every day', subreddit: 'r/tspetite' });
});

test('feedback asks for what each topic needs', () => {
  assert.match(buildSubmission({ topic: 'nope' }).error, /Choose/);
  assert.match(buildSubmission({ topic: 'times' }).error, /how your posts did/);
  assert.match(buildSubmission({ topic: 'rules', message: 'verify first' }).error, /subreddit/);
  assert.match(buildSubmission({ topic: 'other' }).error, /few words/);
  assert.match(buildSubmission({ topic: 'other', subreddit: 'bad name!', message: 'x' }).error, /2-21/);
  assert.match(buildSubmission({ topic: 'other', message: 'x'.repeat(2001) }).error, /under/);
});

test('the hidden spam trap is passed on so the form service drops bot posts', () => {
  assert.equal(buildSubmission({ topic: 'other', message: 'hi', website: 'spam.example' }).submission._gotcha, 'spam.example');
  assert.equal('_gotcha' in buildSubmission({ topic: 'other', message: 'hi' }).submission, false);
});
