import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeMessages, applyMessageUpdate, messagePreview, messageExpiryLabel } from './chat.js';

const message = (id, fields = {}) => ({ _id: id, text: id, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', ...fields });
test('deduplicates socket and HTTP messages, keeps chronological order, and preserves a receipt during a late response', () => {
  const result = mergeMessages([message('b', { seen: true })], [message('a'), message('b', { seen: false })]);
  assert.deepEqual(result.map(item => item._id), ['a', 'b']);
  assert.equal(result[1].seen, true);
});
test('an old history response cannot restore unsent content or overwrite a live edit', () => {
  const updated = message('a', { isUnsent: true, text: '', updatedAt: '2026-01-01T00:01:00Z' });
  assert.equal(mergeMessages([updated], [message('a')])[0].text, '');
  const edit = message('b', { text: 'Edited', updatedAt: '2026-01-01T00:01:00Z' });
  assert.equal(mergeMessages([edit], [message('b')])[0].text, 'Edited');
});
test('updates quotes when a referenced message is unsent', () => {
  const original = message('a');
  const reply = message('b', { replyTo: original });
  const updated = { ...original, isUnsent: true, text: '', updatedAt: '2026-01-01T00:01:00Z' };
  const result = applyMessageUpdate([original, reply], updated);
  assert.equal(result[1].replyTo.isUnsent, true);
  assert.equal(result[1].replyTo.text, '');
});
test('previews distinguish outgoing text, photos, and unsent messages', () => {
  assert.equal(messagePreview(message('a'), true), 'You: a');
  assert.equal(messagePreview(message('a', { text: '', image: 'photo' })), 'Sent a photo');
  assert.equal(messagePreview(message('a', { isUnsent: true })), 'Message unsent');
});

test('expired messages and their quotes disappear even when a late history response arrives', () => {
  const now = Date.now();
  const expired = message('a', { expiresAt: new Date(now - 1000).toISOString() });
  const reply = message('b', { replyTo: expired });
  const result = mergeMessages([], [expired, reply], new Set(), now);
  assert.deepEqual(result.map(item => item._id), ['b']);
  assert.equal(result[0].replyTo, null);
  const removed = new Set(['a']);
  const onceSeen = message('a', { disappearMode: 'after_seen', expiresAt: null });
  assert.equal(mergeMessages([], [onceSeen], removed).length, 0);
  assert.equal(mergeMessages([message('b', { replyTo: onceSeen })], [], removed)[0].replyTo, null);
});

test('late responses cannot erase a read timestamp or extend a disappearing timer', () => {
  const expiresAt = new Date(Date.now() + 86400000).toISOString();
  const seenAt = new Date().toISOString();
  const seen = message('a', { seen: true, seenAt, expiresAt });
  const late = message('a', { seen: false, seenAt: null, expiresAt: null });
  const result = mergeMessages([seen], [late])[0];
  assert.equal(result.expiresAt, expiresAt);
  assert.equal(result.seenAt, seenAt);
  assert.equal(result.seen, true);
});

test('an update arriving after expiry is discarded without restoring content', () => {
  const original = message('a');
  const update = message('a', { expiresAt: new Date(Date.now() - 1000).toISOString() });
  assert.deepEqual(applyMessageUpdate([original], update), []);
});

test('expiry labels explain unread and read timers', () => {
  assert.equal(messageExpiryLabel(message('a', { disappearMode: 'after_seen' })), 'Disappears once seen and chat is left');
  assert.equal(messageExpiryLabel(message('a', { disappearMode: '24h' })), '24 hours after seen');
  const now = Date.now();
  assert.equal(messageExpiryLabel(message('a', { disappearMode: '24h', expiresAt: new Date(now + 20000).toISOString() }), now), 'Disappears in 20s');
});
