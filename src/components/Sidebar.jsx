import { useContext, useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import { ChatContext } from '../../context/ChatContext';
import { messagePreview, relativeTime } from '../lib/chat';
import Avatar from './Avatar';
import Icon from './Icon';

export default function Sidebar({ compose, setCompose, inert }) {
  const { users, selectedUser, setSelectedUser, unseenMessages, inboxLoading, inboxError, getUsers, typingUsers, incomingRequests, outgoingRequests, connectionStates, connectionAction } = useContext(ChatContext);
  const { authUser, onlineUsers, logout, axios } = useContext(AuthContext);
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState('chats');
  const [filter, setFilter] = useState('all');
  const [discovery, setDiscovery] = useState({ users: [], loading: false, error: '' });
  const [busy, setBusy] = useState(null);
  const search = useRef(null);
  const navigate = useNavigate();
  const view = compose ? 'find' : tab;
  useEffect(() => { if (compose) search.current?.focus(); }, [compose]);
  useEffect(() => {
    if (view !== 'find' || !query.trim()) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setDiscovery({ users: [], loading: true, error: '' });
      try {
        const { data } = await axios.get('/api/connections/search', { params: { q: query.trim() }, signal: controller.signal });
        if (!controller.signal.aborted) setDiscovery({ users: data.users, loading: false, error: '' });
      } catch (error) {
        if (!controller.signal.aborted) setDiscovery({ users: [], loading: false, error: error.response?.data?.message || 'Could not search people. Try again.' });
      }
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, view, axios]);
  const switchTab = next => { setTab(next); setCompose(false); setQuery(''); setDiscovery({ users: [], loading: false, error: '' }); };
  const openChat = person => { setSelectedUser(users.find(user => user._id === person._id) || person); setCompose(false); setTab('chats'); setQuery(''); };
  const act = async (action, person) => {
    if (busy) return;
    setBusy(person._id);
    await connectionAction(action, person);
    setBusy(null);
  };
  const filtered = users.filter(user => user.fullName.toLowerCase().includes(query.toLowerCase()) && (filter !== 'unread' || unseenMessages[user._id] > 0))
    .sort((a, b) => (b.lastMessage?._id || '').localeCompare(a.lastMessage?._id || '') || a.fullName.localeCompare(b.fullName));
  const online = users.filter(user => onlineUsers.includes(user._id));
  const matches = people => people.filter(user => user.fullName.toLowerCase().includes(query.toLowerCase()));
  const personCard = person => {
    const saved = connectionStates[person._id];
    const connection = saved && saved.revision >= (person.connection?.revision || 0) ? saved : person.connection;
    const status = connection?.status || 'none';
    return <div className="connection-card" key={person._id}>
      <Avatar user={person} size={44} />
      <div className="connection-person"><strong>{person.fullName}</strong><span>{status === 'outgoing' ? 'Request sent' : status === 'incoming' ? 'Wants to connect with you' : status === 'accepted' ? 'Connected' : person.bio || 'Connect to start chatting'}</span></div>
      <div className="connection-actions" aria-label={`Connection actions for ${person.fullName}`}>
        {status === 'none' && <button className="connection-button" disabled={Boolean(busy)} onClick={() => act('request', { ...person, connection })}>{busy === person._id ? 'Sending…' : 'Connect'}</button>}
        {status === 'incoming' && <><button className="connection-button" disabled={Boolean(busy)} onClick={() => act('accept', { ...person, connection })}>{busy === person._id ? 'Updating…' : 'Accept'}</button><button className="connection-button secondary" disabled={Boolean(busy)} onClick={() => act('dismiss', { ...person, connection })}>Decline</button></>}
        {status === 'outgoing' && <button className="connection-button secondary" disabled={Boolean(busy)} onClick={() => act('dismiss', { ...person, connection })}>{busy === person._id ? 'Updating…' : 'Cancel request'}</button>}
        {status === 'accepted' && <button className="connection-button" onClick={() => openChat(person)}>Chat</button>}
      </div>
    </div>;
  };
  return <aside className="inbox" inert={inert || undefined}>
    <header className="inbox-header">
      <div className="inbox-account"><h1>{authUser.fullName}<span className="account-chevron">⌄</span></h1><button className="icon-button" aria-label="Find people" onClick={() => { switchTab('find'); setCompose(true); }}><Icon name="edit" /></button></div>
      <div className="mobile-account"><button onClick={() => navigate('/profile')}>Edit profile</button><button onClick={logout}>Log out</button></div>
      <label className="search-field"><Icon name="search" size={18} /><input ref={search} aria-label="Search people" placeholder={view === 'find' ? 'Search by name' : 'Search connections'} value={query} onChange={event => { setQuery(event.target.value); setDiscovery({ users: [], loading: Boolean(event.target.value.trim()), error: '' }); }} />{query && <button className="icon-button" aria-label="Clear search" onClick={() => { setQuery(''); setDiscovery({ users: [], loading: false, error: '' }); }}><Icon name="close" size={16} /></button>}</label>
    </header>
    <nav className="connection-tabs" aria-label="People and conversations">
      <button aria-current={view === 'chats' ? 'page' : undefined} onClick={() => switchTab('chats')}>Chats</button>
      <button aria-current={view === 'requests' ? 'page' : undefined} onClick={() => switchTab('requests')}>Requests{incomingRequests.length > 0 && <span className="request-count">{incomingRequests.length}</span>}</button>
      <button aria-current={view === 'find' ? 'page' : undefined} onClick={() => { switchTab('find'); search.current?.focus(); }}>Find people</button>
    </nav>
    {view === 'chats' && !query && online.length > 0 && <div className="active-people" aria-label="Active now">{online.slice(0, 10).map(user => <button key={user._id} onClick={() => openChat(user)}><Avatar user={user} size={58} online ring /><span>{user.fullName.split(' ')[0]}</span></button>)}</div>}
    <div className="inbox-label"><h2>{view === 'chats' ? 'Connections' : view === 'requests' ? 'Connection requests' : 'Find people'}</h2>{view === 'chats' && <div className="inbox-filters"><button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>All</button><button className={filter === 'unread' ? 'active' : ''} onClick={() => setFilter('unread')}>Unread</button></div>}</div>
    {view === 'find' && <p className="inbox-hint">Search for a friend and send a request. You can chat once they accept.</p>}
    <div className="conversation-list" aria-live="polite" aria-busy={view === 'find' ? discovery.loading : inboxLoading}>
      {inboxError && <div className="inline-state"><p>{inboxError}</p><button className="text-button" onClick={getUsers}>Try again</button></div>}
      {view === 'chats' && <>
        {inboxLoading && !users.length && <div className="inline-state">Loading your connections…</div>}
        {!inboxLoading && !inboxError && !filtered.length && <div className="inline-state"><Icon name="message" size={30} /><p>{query ? 'No connections found' : filter === 'unread' ? 'You’re all caught up' : 'Connect with a friend'}</p><small>Only accepted connections can chat with each other.</small>{!query && filter === 'all' && <button className="connection-button" onClick={() => switchTab('find')}>Find people</button>}</div>}
        {filtered.map(user => {
          const unread = unseenMessages[user._id] || 0;
          return <button className={`conversation-row ${selectedUser?._id === user._id ? 'active' : ''} ${unread ? 'unread' : ''}`} key={user._id} onClick={() => openChat(user)}>
            <Avatar user={user} size={54} online={onlineUsers.includes(user._id)} />
            <span className="conversation-copy"><span className="conversation-name">{user.fullName}</span><span className="conversation-preview"><span>{typingUsers[user._id] > Date.now() ? 'Typing…' : user.lastMessage ? messagePreview(user.lastMessage, user.lastMessage.senderId === authUser._id) : 'You’re connected. Say hello!'}</span>{user.lastMessage && <time> · {relativeTime(user.lastMessage.createdAt)}</time>}</span></span>
            {unread > 0 && <span className="unread-count" aria-label={`${unread} unread`}>{unread > 99 ? '99+' : unread}</span>}
          </button>;
        })}
      </>}
      {view === 'requests' && <>
        {!incomingRequests.length && !outgoingRequests.length && !inboxLoading && <div className="inline-state"><p>No connection requests</p><small>New requests will appear here.</small></div>}
        {incomingRequests.length > 0 && <><h3 className="request-heading">Received · {incomingRequests.length}</h3>{matches(incomingRequests).map(personCard)}</>}
        {outgoingRequests.length > 0 && <><h3 className="request-heading">Sent · {outgoingRequests.length}</h3>{matches(outgoingRequests).map(personCard)}</>}
        {query && !matches([...incomingRequests, ...outgoingRequests]).length && <div className="inline-state">No requests match this name.</div>}
      </>}
      {view === 'find' && <>
        {(!query.trim() || discovery.loading || discovery.error || !discovery.users.length) && <div className="inline-state" role="status"><Icon name="search" size={30} /><p>{!query.trim() ? 'Find your people' : discovery.loading ? 'Searching…' : discovery.error || 'No people found'}</p><small>{!query.trim() ? 'Enter their profile name above.' : !discovery.loading && !discovery.error ? 'Try another name.' : ''}</small></div>}
        {query.trim() && discovery.users.map(personCard)}
      </>}
    </div>
    <footer className="inbox-footer"><span className="small-gradient-dot" />QuickChat<span>Stay close.</span></footer>
  </aside>;
}
