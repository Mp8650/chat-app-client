import { useContext, useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import { ChatContext } from '../../context/ChatContext';
import { messagePreview, relativeTime } from '../lib/chat';
import Avatar from './Avatar';
import Icon from './Icon';

export default function Sidebar({ compose, setCompose, inert }) {
  const { users, selectedUser, setSelectedUser, unseenMessages, inboxLoading, inboxError, getUsers, typingUsers } = useContext(ChatContext);
  const { authUser, onlineUsers, logout } = useContext(AuthContext);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const search = useRef(null);
  const navigate = useNavigate();
  useEffect(() => { if (compose) search.current?.focus(); }, [compose]);
  const filtered = users.filter(user => user.fullName.toLowerCase().includes(query.toLowerCase()) && (filter !== 'unread' || unseenMessages[user._id] > 0))
    .sort((a, b) => (b.lastMessage?._id || '').localeCompare(a.lastMessage?._id || '') || a.fullName.localeCompare(b.fullName));
  const online = users.filter(user => onlineUsers.includes(user._id));
  return <aside className="inbox" inert={inert || undefined}>
    <header className="inbox-header">
      <div className="inbox-account"><h1>{authUser.fullName}<span className="account-chevron">⌄</span></h1><button className="icon-button" aria-label="New message" onClick={() => { setCompose(true); setQuery(''); setFilter('all'); }}><Icon name="edit" /></button></div>
      <div className="mobile-account"><button onClick={() => navigate('/profile')}>Edit profile</button><button onClick={logout}>Log out</button></div>
      <label className="search-field"><Icon name="search" size={18} /><input ref={search} aria-label="Search people" placeholder="Search" value={query} onChange={event => setQuery(event.target.value)} />{query && <button className="icon-button" aria-label="Clear search" onClick={() => setQuery('')}><Icon name="close" size={16} /></button>}</label>
    </header>
    {!query && online.length > 0 && <div className="active-people" aria-label="Active now">{online.slice(0, 10).map(user => <button key={user._id} onClick={() => { setSelectedUser(user); setCompose(false); }}><Avatar user={user} size={58} online ring /><span>{user.fullName.split(' ')[0]}</span></button>)}</div>}
    <div className="inbox-label"><h2>{compose ? 'New message' : 'Messages'}</h2><div className="inbox-filters"><button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>All</button><button className={filter === 'unread' ? 'active' : ''} onClick={() => setFilter('unread')}>Unread</button></div></div>
    {compose && <p className="inbox-hint">Choose someone to start a conversation.<button onClick={() => setCompose(false)}>Cancel</button></p>}
    <div className="conversation-list">
      {inboxError && <div className="inline-state"><p>{inboxError}</p><button className="text-button" onClick={getUsers}>Try again</button></div>}
      {inboxLoading && !users.length && <div className="inline-state">Loading your inbox…</div>}
      {!inboxLoading && !inboxError && !filtered.length && <div className="inline-state"><Icon name="search" size={30} /><p>{query ? 'No people found' : filter === 'unread' ? 'You’re all caught up' : 'No other accounts yet'}</p><small>{!query && filter === 'all' ? 'Invite a friend to create an account and start chatting.' : 'Try another search or filter.'}</small></div>}
      {filtered.map(user => {
        const unread = unseenMessages[user._id] || 0;
        return <button className={`conversation-row ${selectedUser?._id === user._id ? 'active' : ''} ${unread ? 'unread' : ''}`} key={user._id} onClick={() => { setSelectedUser(user); setCompose(false); }}>
          <Avatar user={user} size={54} online={onlineUsers.includes(user._id)} />
          <span className="conversation-copy"><span className="conversation-name">{user.fullName}</span><span className="conversation-preview"><span>{typingUsers[user._id] > Date.now() ? 'Typing…' : messagePreview(user.lastMessage, user.lastMessage?.senderId === authUser._id)}</span>{user.lastMessage && <time> · {relativeTime(user.lastMessage.createdAt)}</time>}</span></span>
          {unread > 0 && <span className="unread-count" aria-label={`${unread} unread`}>{unread > 99 ? '99+' : unread}</span>}
        </button>;
      })}
    </div>
    <footer className="inbox-footer"><span className="small-gradient-dot" />QuickChat<span>Stay close.</span></footer>
  </aside>;
}
