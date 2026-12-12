import { useState, useEffect, useLayoutEffect, useRef, useContext, Fragment } from 'react';
import { ChatContext } from '../../context/ChatContext';
import { AuthContext } from '../../context/AuthContext';
import { dateLabel, readImage, REACTIONS, disappearingOption, imageDataSize, formatFileSize } from '../lib/chat';
import toast from 'react-hot-toast';
import Avatar from './Avatar';
import Icon from './Icon';
import MessageBubble from './MessageBubble';

export default function ChatContainer({ showDetails, onToggleDetails, onCompose, onViewPhoto, inert }) {
  const { messages, selectedUser, setSelectedUser, sendMessage, getMessages, loading, error, hasMore, typingUsers, editMessage, disappearingMode } = useContext(ChatContext);
  const { authUser, onlineUsers, socket, connectionStatus } = useContext(AuthContext);
  const [input, setInput] = useState('');
  const [attachment, setAttachment] = useState(null);
  const [reply, setReply] = useState(null);
  const [editing, setEditing] = useState(null);
  const [sending, setSending] = useState(false);
  const [readingImage, setReadingImage] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const viewport = useRef(null);
  const textarea = useRef(null);
  const fileInput = useRef(null);
  const typingTimer = useRef(null);
  const lastTyping = useRef(0);
  const nearBottom = useRef(true);
  const previousHeight = useRef(null);
  const previousCount = useRef(0);
  const mounted = useRef(true);
  const peerId = selectedUser?._id;
  const typing = typingUsers[peerId] > Date.now();
  const online = onlineUsers.includes(peerId);

  useEffect(() => {
    mounted.current = true;
    if (peerId) getMessages(peerId);
    return () => { mounted.current = false; };
  }, [peerId, getMessages]);

  useEffect(() => () => {
    clearTimeout(typingTimer.current);
    if (peerId) socket?.emit('typing', { receiverId: peerId, isTyping: false });
  }, [socket, peerId]);

  useLayoutEffect(() => {
    const element = viewport.current;
    if (!element) return;
    if (previousHeight.current !== null && !loading) {
      element.scrollTop += element.scrollHeight - previousHeight.current;
      previousHeight.current = null;
    } else if (nearBottom.current || previousCount.current === 0) {
      element.scrollTop = element.scrollHeight;
    }
    previousCount.current = messages.length;
  }, [messages, typing, loading]);

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      if (nearBottom.current) element.scrollTop = element.scrollHeight;
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [peerId]);

  const stopTyping = () => {
    clearTimeout(typingTimer.current);
    socket?.emit('typing', { receiverId: peerId, isTyping: false });
    lastTyping.current = 0;
  };
  const changeInput = value => {
    setInput(value);
    if (!value.trim() || editing) { stopTyping(); return; }
    if (Date.now() - lastTyping.current > 1000) {
      socket?.emit('typing', { receiverId: peerId, isTyping: true });
      lastTyping.current = Date.now();
    }
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(stopTyping, 1800);
  };
  const send = async event => {
    event?.preventDefault();
    if (sending || readingImage || (!input.trim() && !attachment)) return;
    if (currentReply?.isUnsent || currentReply?.isUnavailable) { setReply(null); toast.error('This message is no longer available. Choose another message to reply to.'); return; }
    setSending(true);
    setUploadProgress(attachment ? 0 : null);
    stopTyping();
    const success = editing ? await editMessage(editing._id, input.trim())
      : await sendMessage({ text: input.trim(), image: attachment?.dataUrl, replyTo: reply?._id }, peerId, attachment ? event => {
        if (mounted.current && event.total) setUploadProgress(Math.min(100, Math.round(event.loaded / event.total * 100)));
      } : undefined);
    if (!mounted.current) return;
    setSending(false);
    setUploadProgress(null);
    if (success) {
      setInput(''); setAttachment(null); setReply(null); setEditing(null); setEmojiOpen(false);
      nearBottom.current = true;
      if (viewport.current) viewport.current.scrollTop = viewport.current.scrollHeight;
      textarea.current?.focus();
    }
  };
  const selectImage = async event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setReadingImage(true);
    try { const data = await readImage(file); if (mounted.current) setAttachment({ dataUrl: data, name: file.name, size: imageDataSize(data) }); }
    catch (failure) { toast.error(failure.message); }
    finally { if (mounted.current) setReadingImage(false); }
  };
  const startReply = message => {
    setEditing(null); setReply(message); setAttachment(null); textarea.current?.focus();
  };
  const startEdit = message => {
    setReply(null); setEditing(message); setAttachment(null); setInput(message.text); textarea.current?.focus();
  };
  const cancelContext = () => { if (editing) setInput(''); setEditing(null); setReply(null); };
  const currentReply = reply ? messages.find(message => message._id === reply._id) || { ...reply, text: '', image: '', isUnavailable: true } : null;
  const latestOutgoing = [...messages].reverse().find(message => message.senderId === authUser._id && message.kind !== 'system');
  const receiptMessage = latestOutgoing && messages.at(-1)?._id === latestOutgoing._id ? latestOutgoing : null;

  if (!selectedUser) return <section className="empty-chat">
    <div className="empty-chat-icon"><Icon name="send" size={48} /></div>
    <h2>Your messages</h2><p>Send a photo, a hello, or something that made you smile.</p>
    <button className="primary-button" onClick={onCompose}>Send message</button>
    <span className="empty-chat-footnote">A little message. A closer connection.</span>
  </section>;

  return <section className={`chat-panel ${disappearingMode !== 'off' ? 'disappearing-chat' : ''}`} inert={inert || undefined} aria-label={`Conversation with ${selectedUser.fullName}`}>
    <header className="chat-header">
      <button className="icon-button back-button" aria-label="Back to messages" onClick={() => setSelectedUser(null)}><Icon name="back" /></button>
      <Avatar user={selectedUser} size={42} online={online} />
      <div className="chat-person"><h2>{selectedUser.fullName}</h2><span>{typing ? 'Typing…' : online ? 'Active now' : 'Offline'}</span></div>
      <button className={`icon-button ${disappearingMode !== 'off' ? 'timer-active' : ''}`} aria-label="Disappearing messages" title={`Disappearing messages: ${disappearingOption(disappearingMode).label}`} onClick={() => { if (!showDetails) onToggleDetails(); }}><Icon name="timer" size={23} /></button>
      <button className={`icon-button ${showDetails ? 'active' : ''}`} aria-label="Conversation details" aria-expanded={showDetails} onClick={onToggleDetails}><Icon name="info" /></button>
    </header>
    {disappearingMode !== 'off' && <div className="disappearing-banner"><Icon name="timer" size={17} /><div><strong>Disappearing messages · {disappearingOption(disappearingMode).label}</strong><span>{disappearingOption(disappearingMode).description}</span></div><button onClick={() => { if (!showDetails) onToggleDetails(); }}>Change</button></div>}
    {connectionStatus !== 'connected' && <div className="connection-banner" role="status">{connectionStatus === 'connecting' ? 'Connecting to live chat…' : 'Live updates disconnected.'}<button onClick={() => socket?.connect()}>Reconnect</button></div>}
    <div className="message-viewport" ref={viewport} onLoadCapture={() => { if (nearBottom.current && viewport.current) viewport.current.scrollTop = viewport.current.scrollHeight; }} onScroll={() => { const el = viewport.current; nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 100; }}>
      {hasMore ? <button className="load-older text-button" disabled={loading} onClick={() => { previousHeight.current = viewport.current.scrollHeight; getMessages(peerId, messages[0]?._id); }}>{loading ? 'Loading…' : 'Load earlier messages'}</button>
        : <div className="conversation-intro"><Avatar user={selectedUser} size={88} /><h2>{selectedUser.fullName}</h2><p>{selectedUser.bio || 'The best conversations start with hello.'}</p><span>QuickChat</span><button onClick={onToggleDetails}>View profile</button></div>}
      {loading && !messages.length && <div className="inline-state" role="status">Loading messages…</div>}
      {error && <div className="inline-state"><p>{error}</p><button className="text-button" onClick={() => getMessages(peerId)}>Try again</button></div>}
      {messages.map((message, index) => <Fragment key={message._id}>
        {(index === 0 || dateLabel(messages[index - 1].createdAt) !== dateLabel(message.createdAt)) && <div className="date-divider">{dateLabel(message.createdAt)}</div>}
        <MessageBubble message={message} onReply={startReply} onEdit={startEdit} onViewPhoto={onViewPhoto} />
      </Fragment>)}
      {receiptMessage && <div className="read-receipt">{receiptMessage.seen ? 'Seen' : 'Sent'}</div>}
      {typing && <div className="typing-indicator" role="status" aria-label={`${selectedUser.fullName} is typing`}><Avatar user={selectedUser} size={27} /><span><i /><i /><i /></span></div>}
    </div>
    <div className="composer-area">
      {(currentReply || editing) && <div className="composer-context"><Icon name={editing ? 'edit' : 'reply'} size={18} /><div><strong>{editing ? 'Edit message' : `Replying to ${currentReply.senderId === authUser._id ? 'yourself' : selectedUser.fullName}`}</strong><p>{editing ? 'You can edit for 15 minutes after sending.' : currentReply.isUnavailable ? 'Message disappeared' : currentReply.isUnsent ? 'Message unsent' : currentReply.text || 'Photo'}</p></div><button className="icon-button" aria-label="Cancel reply or edit" disabled={sending} onClick={cancelContext}><Icon name="close" size={18} /></button></div>}
      {attachment && <div className="attachment-preview"><img src={attachment.dataUrl} alt="Photo ready to send" /><div><strong>{attachment.name}</strong><span>{formatFileSize(attachment.size)} · Ready to send</span></div><button className="icon-button" disabled={sending} aria-label="Remove photo" onClick={() => setAttachment(null)}><Icon name="close" size={18} /></button></div>}
      {uploadProgress !== null && <div className="upload-status" role="status"><progress value={uploadProgress} max="100" aria-label="Photo upload progress" /><span>{uploadProgress < 100 ? `Uploading photo… ${uploadProgress}%` : 'Finishing upload…'}</span></div>}
      {emojiOpen && <div className="composer-emojis">{[...REACTIONS, '😊', '👋', '✨', '🎉', '💜', '🥰'].map(emoji => <button key={emoji} disabled={sending} onClick={() => { changeInput((input + emoji).slice(0, 4000)); textarea.current?.focus(); }}>{emoji}</button>)}</div>}
      <form className="composer" onSubmit={send}>
        <button type="button" className="icon-button" disabled={sending} aria-label="Choose emoji" aria-expanded={emojiOpen} onClick={() => setEmojiOpen(value => !value)}><Icon name="smile" size={25} /></button>
        <textarea ref={textarea} rows={1} value={input} maxLength={4000} disabled={sending} aria-label={editing ? 'Edit message' : 'Message'} placeholder={editing ? 'Edit your message…' : 'Message…'} onChange={event => changeInput(event.target.value)} onBlur={stopTyping} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); send(); } if (event.key === 'Escape') { cancelContext(); setEmojiOpen(false); } }} />
        <input type="file" hidden ref={fileInput} accept="image/png,image/jpeg,image/webp,image/gif" onChange={selectImage} />
        {!editing && <button type="button" className="icon-button" disabled={sending || readingImage} aria-label="Attach photo" title="Send a photo up to 10 MB" onClick={() => fileInput.current?.click()}><Icon name="image" /></button>}
        {(input.trim() || attachment || editing) ? <button type="submit" className="send-text" disabled={sending || readingImage || (editing && !input.trim())}>{sending ? 'Sending…' : editing ? 'Save' : 'Send'}</button>
: <button type="button" className="icon-button" disabled={sending || readingImage} aria-label="Insert a heart" onClick={() => { setInput('❤️'); textarea.current?.focus(); }}><Icon name="heart" /></button>}
      </form>
      <span className={`composer-hint ${readingImage ? 'is-preparing' : ''}`} role={readingImage ? 'status' : undefined}>{readingImage ? 'Preparing photo…' : 'Enter to send · Shift + Enter for a new line'}</span>
    </div>
  </section>;
}
