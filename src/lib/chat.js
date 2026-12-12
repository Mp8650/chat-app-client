export const REACTIONS = ['❤️', '😂', '😮', '😢', '🔥', '👍'];

export const DISAPPEARING_OPTIONS = [
  { value: 'off', label: 'Off', description: 'Messages stay in this chat.' },
  { value: 'after_seen', label: 'Once seen', description: 'Disappear after the recipient reads them and leaves this chat.' },
  { value: '24h', label: '24 hours', description: 'Disappear 24 hours after the recipient reads them.' },
  { value: '7d', label: '7 days', description: 'Disappear 7 days after the recipient reads them.' },
];
export const disappearingOption = mode => DISAPPEARING_OPTIONS.find(option => option.value === mode) || DISAPPEARING_OPTIONS[0];
export const isMessageLive = (message, now = Date.now(), removed = new Set()) => !removed.has(message._id) && (!message.expiresAt || new Date(message.expiresAt).getTime() > now);

export function mergeMessages(existing, incoming, removed = new Set(), now = Date.now()) {
  const byId = new Map(existing.map(message => [message._id, message]));
  for (const message of incoming) {
    const previous = byId.get(message._id);
    const newer = previous && new Date(previous.updatedAt || previous.createdAt) > new Date(message.updatedAt || message.createdAt) ? previous : message;
    byId.set(message._id, { ...newer, seen: Boolean(previous?.seen || message.seen), seenAt: previous?.seenAt || message.seenAt, expiresAt: previous?.expiresAt || message.expiresAt });
  }
  return [...byId.values()].filter(message => isMessageLive(message, now, removed)).map(message => ({
    ...message, replyTo: message.replyTo && !isMessageLive(message.replyTo, now, removed) ? null : message.replyTo,
  })).sort((a, b) => a._id.localeCompare(b._id));
}

export function applyMessageUpdate(messages, updated, removed = new Set()) {
  return mergeMessages(messages.map(message => {
    if (message._id === updated._id) return mergeMessages([message], [updated])[0];
    if (message.replyTo?._id === updated._id) return { ...message, replyTo: updated };
    return message;
  }).filter(Boolean), [], removed);
}

export function messagePreview(message, mine = false) {
  if (!message) return 'Start a conversation';
  if (!isMessageLive(message)) return 'Message disappeared';
  if (message.kind === 'system') return message.text;
  const content = message.isUnsent ? 'Message unsent' : message.text || (message.image ? 'Sent a photo' : '');
  return mine ? `You: ${content}` : content;
}

export function messageExpiryLabel(message, now = Date.now()) {
  if (!message.disappearMode || message.disappearMode === 'off') return '';
  if (message.expiresAt) {
    const seconds = Math.max(0, Math.ceil((new Date(message.expiresAt).getTime() - now) / 1000));
    if (seconds < 60) return `Disappears in ${seconds}s`;
    const minutes = Math.ceil(seconds / 60);
    if (minutes < 60) return `Disappears in ${minutes}m`;
    const hours = Math.ceil(minutes / 60);
    return hours < 24 ? `Disappears in ${hours}h` : `Disappears in ${Math.ceil(hours / 24)}d`;
  }
  return message.disappearMode === 'after_seen' ? 'Disappears once seen and chat is left' : `${disappearingOption(message.disappearMode).label} after seen`;
}

export function formatTime(value) {
  return new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}
export function relativeTime(value) {
  if (!value) return '';
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value)) / 60000));
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h`;
  return `${Math.floor(minutes / 1440)}d`;
}
export function dateLabel(value) {
  return new Date(value).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export function imageDataSize(dataUrl) {
  const encoded = dataUrl.slice(dataUrl.indexOf(',') + 1);
  return Math.floor(encoded.length * 3 / 4) - (encoded.endsWith('==') ? 2 : encoded.endsWith('=') ? 1 : 0);
}
export function formatFileSize(bytes) {
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
export async function readImage(file) {
  const original = await new Promise((resolve, reject) => {
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) return reject(new Error('Choose a PNG, JPEG, WebP or GIF image'));
    if (file.size > MAX_IMAGE_BYTES) return reject(new Error('Choose an image up to 10 MB'));
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read this image'));
    reader.readAsDataURL(file);
  });
  // Keep animation and avoid recompressing small images. Use WebP to preserve PNG transparency.
  if (file.type === 'image/gif' || file.size <= 2 * 1024 * 1024) return original;
  const image = new Image();
  try {
    image.src = original;
    await image.decode();
    const ratio = Math.min(1, 2048 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    const context = canvas.getContext('2d');
    if (!context) return original;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const optimized = canvas.toDataURL(file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp', 0.85);
    canvas.width = 0; canvas.height = 0;
    return optimized.startsWith('data:image/') && optimized.length < original.length ? optimized : original;
  } catch { return original; }
}
