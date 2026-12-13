import { mediaUrl } from '../lib/media';
import { useContext, useState, useRef, useEffect } from 'react';
import { ChatContext } from '../../context/ChatContext';
import { AuthContext } from '../../context/AuthContext';
import Avatar from './Avatar';
import Icon from './Icon';
import { DISAPPEARING_OPTIONS } from '../lib/chat';

export default function RightSidebar({ onClose, onViewPhoto, modal = false }) {
  const { selectedUser, messages, hasMore, disappearingMode, settingsLoaded, updateDisappearingMode, connectionAction } = useContext(ChatContext);
  const [saving, setSaving] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removing, setRemoving] = useState(false);
  const panel = useRef(null);
  const closeButton = useRef(null);
  useEffect(() => {
    if (!modal) return;
    const previous = document.activeElement;
    closeButton.current?.focus();
    const keydown = event => {
      if (event.target.closest?.('.photo-viewer')) return;
      if (event.key === 'Escape') { event.preventDefault(); onClose(); }
      if (event.key !== 'Tab') return;
      const items = [...panel.current.querySelectorAll('button, input, a[href]')].filter(element => !element.matches(':disabled') && element.getClientRects().length);
      const first = items[0], last = items.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', keydown);
    return () => { document.removeEventListener('keydown', keydown); if (previous?.isConnected) previous.focus(); };
  }, [modal, onClose]);
  const { onlineUsers } = useContext(AuthContext);
  const images = messages.filter(message => message.image && !message.isUnsent);
  return <aside className="details-panel" ref={panel} role={modal ? 'dialog' : undefined} aria-modal={modal || undefined} aria-label="Conversation details">
    <header><h2>Details</h2><button className="icon-button" ref={closeButton} aria-label="Close details" onClick={onClose}><Icon name="close" /></button></header>
    <div className="details-profile"><Avatar user={selectedUser} size={88} online={onlineUsers.includes(selectedUser._id)} /><h2>{selectedUser.fullName}</h2><span>{onlineUsers.includes(selectedUser._id) ? 'Active now' : 'Offline'}</span><p>{selectedUser.bio || 'No bio yet.'}</p></div>
    <div className="details-section disappearing-settings">
      <h3><span className="disappearing-heading"><Icon name="timer" size={18} />Disappearing messages</span></h3>
      <p>Choose when new messages disappear for both people.</p>
      <fieldset disabled={saving || !settingsLoaded} aria-label="Disappearing messages timer">
        {DISAPPEARING_OPTIONS.map(option => <label className={disappearingMode === option.value ? 'checked' : ''} key={option.value}>
          <input type="radio" name="disappearing-mode" value={option.value} checked={disappearingMode === option.value} onChange={async () => { setSaving(true); await updateDisappearingMode(option.value); setSaving(false); }} />
          <span><strong>{option.label}</strong><small>{option.description}</small></span>
        </label>)}
      </fieldset>
      <small className="disappearing-note" role="status">{saving ? 'Updating for both people…' : 'Changes apply to new messages. Earlier disappearing messages keep their timer.'}</small>
    </div>
    <div className="details-section"><h3>Shared photos<span>{images.length}</span></h3>{hasMore && <p className="muted-text">Load earlier messages to see older photos.</p>}
      {images.length ? <div className="media-grid">{images.map(message => <button type="button" className="photo-thumbnail" aria-label="View shared photo" key={message._id} onClick={() => onViewPhoto(message._id)}><img src={mediaUrl(message.image)} alt="Shared photo" loading="lazy" /></button>)}</div> : <div className="media-empty"><Icon name="image" size={28} /><p>Photos you share will appear here.</p></div>}
    </div>
    <div className="details-section remove-connection">
      <h3>Connection</h3>
      {confirmRemove ? <div role="group" aria-label="Confirm removing connection"><p>Remove {selectedUser.fullName}? Neither of you can chat until you connect again. Saved history will be available if you reconnect.</p><div className="connection-actions"><button className="connection-button danger" disabled={removing} onClick={async () => { setRemoving(true); await connectionAction('remove', selectedUser); setRemoving(false); }}>{removing ? 'Removing…' : 'Remove connection'}</button><button className="connection-button secondary" disabled={removing} onClick={() => setConfirmRemove(false)}>Keep connection</button></div></div> : <button className="connection-button secondary danger-text" onClick={() => setConfirmRemove(true)}>Remove connection</button>}
    </div>
    <div className="details-tip"><Icon name="heart" size={18} /><p>Double-click a message to react with a heart. Open its options for more reactions.</p></div>
  </aside>;
}
