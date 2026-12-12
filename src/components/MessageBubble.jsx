import { mediaUrl } from '../lib/media';
import { useContext, useState } from 'react';
import { AuthContext } from '../../context/AuthContext';
import { ChatContext } from '../../context/ChatContext';
import { REACTIONS, formatTime, messageExpiryLabel, disappearingOption } from '../lib/chat';
import Avatar from './Avatar';
import Icon from './Icon';

export default function MessageBubble({ message, onReply, onEdit, onViewPhoto }) {
  const { authUser } = useContext(AuthContext);
  const { selectedUser, reactToMessage, unsendMessage, now } = useContext(ChatContext);
  const [menu, setMenu] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const mine = message.senderId === authUser._id;
  const editable = mine && message.text && Date.now() - new Date(message.createdAt) < 15 * 60 * 1000;
  const reactions = Object.entries((message.reactions || []).reduce((all, item) => ({ ...all, [item.emoji]: (all[item.emoji] || 0) + 1 }), {}));
  const action = async callback => {
    setBusy(true);
    await callback();
    setBusy(false); setMenu(false); setConfirming(false);
  };
  if (message.kind === 'system') return <div className="system-message"><Icon name="timer" size={14} /><span>{mine ? 'You' : selectedUser.fullName} set disappearing messages to <strong>{disappearingOption(message.systemMode).label}</strong>.</span></div>;
  return <div className={`message-row ${mine ? 'outgoing' : 'incoming'}`}>
    {!mine && <Avatar user={selectedUser} size={27} />}
    <div className="message-stack">
      {!message.isUnsent && message.replyTo && <div className="reply-context"><span><Icon name="reply" size={13} />{mine ? 'You replied' : 'Replied to a message'}</span><blockquote>{message.replyTo.isUnsent ? 'Message unsent' : message.replyTo.text || 'Photo'}</blockquote></div>}
      <div className="bubble-and-actions">
        <div className={`message-bubble ${message.image ? 'has-image' : ''} ${message.isUnsent ? 'unsent' : ''}`} onDoubleClick={() => !message.isUnsent && reactToMessage(message._id, '❤️')} title={`Sent ${formatTime(message.createdAt)}`}>
          {message.isUnsent ? <em>Message unsent</em> : <>
            {message.image && <button type="button" className="photo-thumbnail" aria-label="View shared photo" onClick={() => onViewPhoto(message._id)} onDoubleClick={event => event.stopPropagation()}><img className="message-image" src={mediaUrl(message.image)} alt="Shared photo" loading="lazy" /></button>}
            {message.text && <p>{message.text}</p>}
          </>}
        </div>
        {!message.isUnsent && <div className="message-actions">
          <button className="icon-button quick-reply" aria-label="Reply to message" title="Reply" onClick={() => onReply(message)}><Icon name="reply" size={17} /></button>
          <button className="icon-button" aria-label="Message options and reactions" aria-expanded={menu} onClick={() => { setMenu(value => !value); setConfirming(false); }}><Icon name="more" size={19} /></button>
        </div>}
      </div>
      {menu && <div className="message-menu">
        {confirming ? <><p>Unsend this message for everyone?</p><div className="confirm-actions"><button onClick={() => setConfirming(false)}>Cancel</button><button className="danger-text" disabled={busy} onClick={() => action(() => unsendMessage(message._id))}>{busy ? 'Unsending…' : 'Unsend'}</button></div></>
          : <><div className="reaction-picker" aria-label="React to message">{REACTIONS.map(emoji => <button key={emoji} disabled={busy} aria-label={`React ${emoji}`} onClick={() => action(() => reactToMessage(message._id, emoji))}>{emoji}</button>)}</div><div className="menu-actions"><button onClick={() => { onReply(message); setMenu(false); }}>Reply</button>{editable && <button onClick={() => { onEdit(message); setMenu(false); }}>Edit</button>}{mine && <button className="danger-text" onClick={() => setConfirming(true)}>Unsend</button>}<button onClick={() => setMenu(false)}>Close</button></div></>}
      </div>}
      {reactions.length > 0 && <div className="message-reactions">{reactions.map(([emoji, count]) => <button key={emoji} className={message.reactions.some(item => item.userId === authUser._id && item.emoji === emoji) ? 'own-reaction' : ''} aria-label={`${emoji}, ${count} reaction${count > 1 ? 's' : ''}; toggle your reaction`} onClick={() => reactToMessage(message._id, emoji)}>{emoji}{count > 1 && <span>{count}</span>}</button>)}</div>}
      <div className="message-meta"><time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>{message.editedAt && <span> · Edited</span>}</div>
      {message.disappearMode && message.disappearMode !== 'off' && <div className="message-expiry"><Icon name="timer" size={11} />{messageExpiryLabel(message, now)}</div>}
    </div>
  </div>;
}
