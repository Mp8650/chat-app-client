export function mediaUrl(value) {
  if (!value?.startsWith('/uploads/')) return value;
  return new URL(value, import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000').href;
}
