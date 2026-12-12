import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { mediaUrl } from '../lib/media';
import Avatar from './Avatar';
import Icon from './Icon';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const distance = ([a, b]) => Math.hypot(a.x - b.x, a.y - b.y);
const midpoint = ([a, b]) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

function PhotoCanvas({ photo, onPrevious, onNext }) {
  const stage = useRef(null);
  const image = useRef(null);
  const pointers = useRef(new Map());
  const gesture = useRef(null);
  const lastTap = useRef(null);
  const pointerType = useRef('mouse');
  const current = useRef({ scale: 1, x: 0, y: 0 });
  const [transform, setTransform] = useState(current.current);
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const update = value => {
    const element = image.current, viewport = stage.current;
    if (!element || !viewport) return;
    const scale = clamp(value.scale, 1, 4);
    const maxX = Math.max(0, (element.clientWidth * scale - viewport.clientWidth) / 2);
    const maxY = Math.max(0, (element.clientHeight * scale - viewport.clientHeight) / 2);
    current.current = { scale, x: clamp(value.x, -maxX, maxX), y: clamp(value.y, -maxY, maxY) };
    setTransform(current.current);
  };
  const zoom = scale => update({ scale, x: 0, y: 0 });
  const localPoint = point => {
    const rect = stage.current.getBoundingClientRect();
    return { x: point.x - rect.left - rect.width / 2, y: point.y - rect.top - rect.height / 2 };
  };
  const pointerDown = event => {
    if (event.button !== 0 || status !== 'loaded') return;
    pointerType.current = event.pointerType;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    stage.current.setPointerCapture(event.pointerId);
    if (pointers.current.size === 1) gesture.current = { x: event.clientX, y: event.clientY, moved: false, pinched: false };
    else { gesture.current.pinched = true; lastTap.current = null; }
  };
  const pointerMove = event => {
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    const before = [...pointers.current.values()];
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const after = [...pointers.current.values()];
    if (Math.hypot(event.clientX - gesture.current.x, event.clientY - gesture.current.y) > 8) gesture.current.moved = true;
    if (after.length === 2 && distance(before) > 0) {
      const oldCenter = localPoint(midpoint(before)), center = localPoint(midpoint(after));
      const scale = clamp(current.current.scale * distance(after) / distance(before), 1, 4);
      const ratio = scale / current.current.scale;
      update({ scale, x: center.x - (oldCenter.x - current.current.x) * ratio, y: center.y - (oldCenter.y - current.current.y) * ratio });
    } else if (after.length === 1 && current.current.scale > 1) {
      update({ ...current.current, x: current.current.x + event.clientX - previous.x, y: current.current.y + event.clientY - previous.y });
    }
  };
  const pointerUp = event => {
    const start = gesture.current;
    if (!pointers.current.delete(event.pointerId) || !start) return;
    if (stage.current.hasPointerCapture(event.pointerId)) stage.current.releasePointerCapture(event.pointerId);
    if (event.type === 'pointercancel' || start.pinched || pointers.current.size) return;
    const dx = event.clientX - start.x, dy = event.clientY - start.y;
    if (current.current.scale === 1 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      lastTap.current = null;
      if (dx < 0) onNext?.(); else onPrevious?.();
    } else if (event.pointerType === 'touch' && !start.moved) {
      const previous = lastTap.current;
      if (previous && Date.now() - previous.time < 300 && Math.hypot(event.clientX - previous.x, event.clientY - previous.y) < 30) {
        zoom(current.current.scale > 1 ? 1 : 2);
        lastTap.current = null;
      } else lastTap.current = { time: Date.now(), x: event.clientX, y: event.clientY };
    }
  };
  return <>
    <div className={`photo-viewer-stage ${transform.scale > 1 ? 'is-zoomed' : ''}`} ref={stage} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp} onDoubleClick={event => { if (status === 'loaded' && pointerType.current !== 'touch' && event.detail === 2) zoom(current.current.scale > 1 ? 1 : 2); }}>
      {status === 'loading' && <p className="photo-viewer-state" role="status">Loading photo…</p>}
      {status === 'error' && <div className="photo-viewer-state" role="alert"><Icon name="image" size={32} /><p>This photo could not be loaded.</p><button className="primary-button" onClick={() => { setStatus('loading'); setAttempt(value => value + 1); }}>Try again</button></div>}
      <img key={attempt} ref={image} className={`photo-viewer-image ${status === 'loaded' ? 'is-loaded' : ''}`} hidden={status === 'error'} src={mediaUrl(photo.image)} alt={photo.text || 'Shared photo'} draggable="false" onLoad={() => setStatus('loaded')} onError={() => setStatus('error')} style={{ transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})` }} />
    </div>
    <div className="photo-viewer-zoom" aria-label="Photo zoom controls">
      <button className="icon-button" aria-label="Zoom out" disabled={status !== 'loaded' || transform.scale <= 1} onClick={() => zoom(transform.scale - .5)}><Icon name="zoomOut" /></button>
      <button className="photo-zoom-reset" aria-label="Reset photo zoom" disabled={status !== 'loaded'} onClick={() => zoom(1)}>{Math.round(transform.scale * 100)}%</button>
      <button className="icon-button" aria-label="Zoom in" disabled={status !== 'loaded' || transform.scale >= 4} onClick={() => zoom(transform.scale + .5)}><Icon name="zoomIn" /></button>
    </div>
  </>;
}

export default function PhotoViewer({ photo, photos, sender, onSelect, onClose }) {
  const dialog = useRef(null);
  const index = photos.findIndex(item => item._id === photo._id);
  const previous = index > 0 ? () => onSelect(photos[index - 1]._id) : undefined;
  const next = index < photos.length - 1 ? () => onSelect(photos[index + 1]._id) : undefined;
  useEffect(() => {
    const element = dialog.current;
    const previousFocus = document.activeElement;
    element.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { element.close(); document.body.style.overflow = overflow; if (previousFocus?.isConnected) previousFocus.focus(); };
  }, []);
  return createPortal(<dialog className="photo-viewer" ref={dialog} aria-label="Photo viewer" onCancel={event => { event.preventDefault(); event.stopPropagation(); onClose(); }} onKeyDown={event => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onClose(); }
    if (event.key === 'Tab') {
      const buttons = [...dialog.current.querySelectorAll('button:not(:disabled)')];
      const first = buttons[0], last = buttons.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault(); event.stopPropagation();
      if (event.key === 'ArrowLeft') previous?.(); else next?.();
    }
  }}>
    <header className="photo-viewer-header"><Avatar user={sender} size={36} /><div><h2>{sender.fullName}</h2><time dateTime={photo.createdAt}>{new Date(photo.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</time></div><button className="icon-button" aria-label="Close photo viewer" autoFocus onClick={onClose}><Icon name="close" /></button></header>
    <PhotoCanvas key={photo._id} photo={photo} onPrevious={previous} onNext={next} />
    <footer className="photo-viewer-footer">{photo.text && <p className="photo-viewer-caption">{photo.text}</p>}<div className="photo-viewer-navigation"><button className="icon-button" aria-label="Previous photo" disabled={!previous} onClick={previous}><Icon name="back" /></button><span aria-live="polite">{index + 1} of {photos.length}</span><button className="icon-button" aria-label="Next photo" disabled={!next} onClick={next}><Icon name="back" className="photo-next-icon" /></button></div><p className="photo-viewer-hint">Swipe to browse · Pinch or double-tap to zoom</p></footer>
  </dialog>, document.body);
}
