/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { AuthContext } from './AuthContext';
import { mergeMessages, applyMessageUpdate } from '../src/lib/chat';
import toast from 'react-hot-toast';

export const ChatContext = createContext();
const emptyThread = { messages: [], loading: false, hasMore: false, error: '' };
const activeWindow = () => document.visibilityState === 'visible' && document.hasFocus();

export function ChatProvider({ children }) {
  const { socket, axios, authUser } = useContext(AuthContext);
  const [threads, setThreads] = useState({});
  const [users, setUsers] = useState([]);
  const [incomingRequests, setIncomingRequests] = useState([]);
  const [outgoingRequests, setOutgoingRequests] = useState([]);
  const [connectionStates, setConnectionStates] = useState({});
  const relationshipRef = useRef({});
  const relationshipEpoch = useRef(0);
  const [selectedUser, selectUser] = useState(null);
  const [unseenMessages, setUnseenMessages] = useState({});
  const [inboxLoading, setInboxLoading] = useState(false);
  const [inboxError, setInboxError] = useState('');
  const [typingUsers, setTypingUsers] = useState({});
  const [settings, setSettings] = useState({});
  const [now, setNow] = useState(Date.now());
  const removedIds = useRef(new Set());
  const cacheGeneration = useRef(0);
  const inboxRevision = useRef(0);
  const selectedRef = useRef(null);
  const receivedIds = useRef(new Set());
  const userId = authUser?._id;
  const sessionRef = useRef(userId);
  sessionRef.current = userId;

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
      setTypingUsers(previous => {
      const entries = Object.entries(previous).filter(([, expires]) => expires > Date.now());
      return entries.length === Object.keys(previous).length ? previous : Object.fromEntries(entries);
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const setSelectedUser = useCallback(user => {
    if (user && relationshipRef.current[user._id]?.status !== 'accepted') return;
    selectedRef.current = user;
    selectUser(user);
  }, []);

  const clearPeer = useCallback(peerId => {
    if (selectedRef.current?._id === peerId) setSelectedUser(null);
    const withoutPeer = previous => { const next = { ...previous }; delete next[peerId]; return next; };
    setThreads(withoutPeer); setSettings(withoutPeer); setTypingUsers(withoutPeer); setUnseenMessages(withoutPeer);
    setUsers(previous => previous.filter(user => user._id !== peerId));
  }, [setSelectedUser]);

  const applyConnection = useCallback(({ peerId, connection }) => {
    if (!connection || (relationshipRef.current[peerId]?.revision || 0) > connection.revision) return;
    const current = relationshipRef.current[peerId];
    if (current?.revision === connection.revision && current.status === connection.status) return;
    relationshipEpoch.current++;
    relationshipRef.current = { ...relationshipRef.current, [peerId]: connection };
    setConnectionStates(relationshipRef.current);
    setIncomingRequests(previous => previous.filter(user => user._id !== peerId));
    setOutgoingRequests(previous => previous.filter(user => user._id !== peerId));
    if (connection.status !== 'accepted') clearPeer(peerId);
  }, [clearPeer]);

  const getUsers = useCallback(async () => {
    if (!userId) return;
    const revision = inboxRevision.current;
    const epoch = relationshipEpoch.current;
    setInboxLoading(true);
    try {
      const { data } = await axios.get('/api/messages/users');
      if (sessionRef.current !== userId || epoch !== relationshipEpoch.current) return;
      if (!data.success) throw new Error(data.message);
      const snapshots = data.connectionStates || {};
      relationshipRef.current = snapshots;
      setConnectionStates(snapshots);
      setIncomingRequests(data.incomingRequests || []);
      setOutgoingRequests(data.outgoingRequests || []);
      if (selectedRef.current && snapshots[selectedRef.current._id]?.status !== 'accepted') clearPeer(selectedRef.current._id);
      setUsers(previous => data.users.map(user => {
        const current = previous.find(item => item._id === user._id);
        const latest = mergeMessages(inboxRevision.current !== revision && current?.lastMessage ? [current.lastMessage] : [], user.lastMessage ? [user.lastMessage] : [], removedIds.current).at(-1);
        return { ...user, lastMessage: latest || null };
      }));
      setUnseenMessages(data.unseenMessages || {});
      setInboxError('');
    } catch (error) {
      if (sessionRef.current === userId) setInboxError(error.response?.data?.message || 'Could not load your inbox');
    } finally { if (sessionRef.current === userId) setInboxLoading(false); }
  }, [axios, userId, clearPeer]);

  const applySettings = useCallback(({ peerId, ...snapshot }) => {
    if (relationshipRef.current[peerId]?.status !== 'accepted') return;
    setSettings(previous => (previous[peerId]?.revision || 0) > snapshot.revision ? previous : { ...previous, [peerId]: snapshot });
  }, []);

  const getMessages = useCallback(async (peerId, before) => {
    if (!userId) return;
    const generation = cacheGeneration.current;
    const connectionRevision = relationshipRef.current[peerId]?.revision;
    setThreads(previous => ({ ...previous, [peerId]: { ...(previous[peerId] || emptyThread), loading: true, error: '' } }));
    try {
      const { data } = await axios.get(`/api/messages/${peerId}`, { params: { before, read: activeWindow() } });
      if (sessionRef.current !== userId || generation !== cacheGeneration.current || relationshipRef.current[peerId]?.status !== 'accepted' || connectionRevision !== relationshipRef.current[peerId]?.revision) return;
      if (!data.success) throw new Error(data.message);
      setThreads(previous => ({ ...previous, [peerId]: { messages: mergeMessages(previous[peerId]?.messages || [], data.messages, removedIds.current), loading: false, hasMore: data.hasMore, error: '' } }));
      if (data.settings) applySettings({ peerId, ...data.settings });
      await getUsers();
    } catch (error) {
      if (sessionRef.current !== userId || generation !== cacheGeneration.current) return;
      if (error.response?.status === 403) { clearPeer(peerId); await getUsers(); return; }
      setThreads(previous => ({ ...previous, [peerId]: { ...(previous[peerId] || emptyThread), loading: false, error: error.response?.data?.message || 'Could not load messages' } }));
    }
  }, [axios, userId, getUsers, applySettings, clearPeer]);

  useEffect(() => {
    setThreads({}); setUsers([]); setSelectedUser(null); setUnseenMessages({}); setTypingUsers({}); setSettings({});
    receivedIds.current.clear();
    removedIds.current.clear();
    relationshipRef.current = {}; setConnectionStates({}); setIncomingRequests([]); setOutgoingRequests([]);
    relationshipEpoch.current++;
    cacheGeneration.current++;
    if (userId) getUsers();
  }, [userId, getUsers, setSelectedUser]);

  const updatePreview = useCallback(message => {
    inboxRevision.current++;
    const peerId = message.senderId === userId ? message.receiverId : message.senderId;
    setUsers(previous => previous.map(user => user._id === peerId ? { ...user, lastMessage: mergeMessages(user.lastMessage ? [user.lastMessage] : [], [message], removedIds.current).at(-1) || null } : user));
  }, [userId]);

  const applyUpdate = useCallback(message => {
    const peerId = message.senderId === userId ? message.receiverId : message.senderId;
    if (relationshipRef.current[peerId]?.status !== 'accepted') return;
    setThreads(previous => ({ ...previous, [peerId]: { ...(previous[peerId] || emptyThread), messages: applyMessageUpdate(previous[peerId]?.messages || [], message, removedIds.current) } }));
    updatePreview(message);
  }, [userId, updatePreview]);

  useEffect(() => {
    if (!socket || !userId) return;
    let refreshTimer;
    const refreshInbox = () => { clearTimeout(refreshTimer); refreshTimer = setTimeout(getUsers, 150); };
    const onMessage = message => {
      const duplicate = receivedIds.current.has(message._id);
      receivedIds.current.add(message._id);
      if (receivedIds.current.size > 1000) receivedIds.current.delete(receivedIds.current.values().next().value);
      const peerId = message.senderId === userId ? message.receiverId : message.senderId;
      if (relationshipRef.current[peerId]?.status !== 'accepted') { refreshInbox(); return; }
      if (removedIds.current.has(message._id)) return;
      setThreads(previous => ({ ...previous, [peerId]: { ...(previous[peerId] || emptyThread), messages: mergeMessages(previous[peerId]?.messages || [], [message], removedIds.current) } }));
      updatePreview(message);
      if (!duplicate && message.receiverId === userId && message.kind !== 'system') {
        setUnseenMessages(previous => ({ ...previous, [peerId]: (previous[peerId] || 0) + 1 }));
        if (selectedRef.current?._id === peerId && activeWindow()) {
          axios.put(`/api/messages/mark/${message._id}`).catch(() => refreshInbox());
        }
      }
      setTypingUsers(previous => ({ ...previous, [peerId]: 0 }));
      refreshInbox();
    };
    const onSeen = ({ readerId, peerId, messageIds, messages: records = [] }) => {
      const peer = readerId === userId ? peerId : readerId;
      if (relationshipRef.current[peer]?.status !== 'accepted') return;
      const ids = new Set(messageIds);
      const metadata = new Map(records.map(record => [record._id, record]));
      setThreads(previous => ({ ...previous, [peer]: { ...(previous[peer] || emptyThread), messages: mergeMessages((previous[peer]?.messages || []).map(message => ids.has(message._id) ? { ...message, ...metadata.get(message._id), seen: true } : message), [], removedIds.current) } }));
      setUsers(previous => previous.map(user => ids.has(user.lastMessage?._id) ? { ...user, lastMessage: { ...user.lastMessage, ...metadata.get(user.lastMessage._id), seen: true } } : user));
      if (readerId === userId) refreshInbox();
    };
    const onTyping = ({ senderId, isTyping }) => {
      if (relationshipRef.current[senderId]?.status === 'accepted') setTypingUsers(previous => ({ ...previous, [senderId]: isTyping ? Date.now() + 4500 : 0 }));
    };
    const onConnection = payload => { applyConnection(payload); refreshInbox(); };
    const onReconnect = async () => {
      cacheGeneration.current++;
      setThreads({});
      await getUsers();
      if (selectedRef.current) getMessages(selectedRef.current._id);
    };
    const onExpired = ({ senderId, receiverId, messageIds }) => {
      messageIds.forEach(id => removedIds.current.add(id));
      inboxRevision.current++;
      const peer = senderId === userId ? receiverId : senderId;
      setThreads(previous => ({ ...previous, [peer]: { ...(previous[peer] || emptyThread), messages: mergeMessages(previous[peer]?.messages || [], [], removedIds.current) } }));
      setUsers(previous => previous.map(user => user._id === peer ? { ...user, lastMessage: user.lastMessage && !removedIds.current.has(user.lastMessage._id) ? user.lastMessage : null } : user));
      refreshInbox();
    };
    socket.on('newMessage', onMessage);
    socket.on('messageUpdated', applyUpdate);
    socket.on('messagesSeen', onSeen);
    socket.on('typing', onTyping);
    socket.on('connect', onReconnect);
    socket.on('messagesExpired', onExpired);
    socket.on('conversationSettings', applySettings);
    socket.on('connectionChanged', onConnection);
    return () => {
      clearTimeout(refreshTimer);
      socket.off('newMessage', onMessage); socket.off('messageUpdated', applyUpdate);
      socket.off('messagesSeen', onSeen); socket.off('typing', onTyping); socket.off('connect', onReconnect);
      socket.off('messagesExpired', onExpired); socket.off('conversationSettings', applySettings);
      socket.off('connectionChanged', onConnection);
    };
  }, [socket, userId, axios, updatePreview, applyUpdate, getUsers, getMessages, applySettings, applyConnection]);

  const selectedPeerId = selectedUser?._id;
  useEffect(() => {
    if (!socket || !userId || !selectedPeerId) return;
    const open = () => { if (document.visibilityState === 'visible' && socket.connected) socket.emit('chat:open', { peerId: selectedPeerId }); };
    const leave = () => {
      if (socket.connected) socket.emit('chat:leave', { peerId: selectedPeerId });
      else axios.post(`/api/messages/conversations/${selectedPeerId}/leave`).catch(() => {});
    };
    const visibility = () => document.visibilityState === 'visible' ? open() : leave();
    open();
    socket.on('connect', open);
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', leave);
    return () => { socket.off('connect', open); document.removeEventListener('visibilitychange', visibility); window.removeEventListener('pagehide', leave); leave(); };
  }, [socket, userId, selectedPeerId, axios]);

  useEffect(() => {
    const readActive = () => { if (selectedRef.current && activeWindow()) getMessages(selectedRef.current._id); };
    window.addEventListener('focus', readActive);
    document.addEventListener('visibilitychange', readActive);
    return () => { window.removeEventListener('focus', readActive); document.removeEventListener('visibilitychange', readActive); };
  }, [getMessages]);

  const sendMessage = async (body, peerId = selectedUser?._id, onUploadProgress) => {
    if (!peerId) return false;
    const sessionId = userId;
    const connectionRevision = relationshipRef.current[peerId]?.revision;
    try {
      const { data } = await axios.post(`/api/messages/send/${peerId}`, body, { onUploadProgress });
      if (sessionRef.current !== sessionId || relationshipRef.current[peerId]?.status !== 'accepted' || relationshipRef.current[peerId]?.revision !== connectionRevision) return false;
      if (!data.success) throw new Error(data.message);
      setThreads(previous => ({ ...previous, [peerId]: { ...(previous[peerId] || emptyThread), messages: mergeMessages(previous[peerId]?.messages || [], [data.newMessage], removedIds.current) } }));
      updatePreview(data.newMessage);
      return true;
    } catch (error) { toast.error(error.response?.data?.message || 'Message could not be sent. Please try again.'); return false; }
  };

  const mutateMessage = async (method, path, body) => {
    const sessionId = userId;
    try {
      const { data } = await axios[method](path, body);
      if (sessionRef.current !== sessionId) return false;
      if (!data.success) throw new Error(data.message);
      applyUpdate(data.message);
      return true;
    } catch (error) { toast.error(error.response?.data?.message || error.message); return false; }
  };

  const thread = threads[selectedUser?._id] || emptyThread;
  const connectionAction = async (action, person) => {
    const sessionId = userId;
    const peerId = person._id;
    const revision = relationshipRef.current[peerId]?.revision || person.connection?.revision;
    const path = `/api/connections/${peerId}${action === 'request' ? '/request' : action === 'accept' ? '/accept' : action === 'dismiss' ? '/request' : ''}`;
    try {
      const { data } = ['dismiss', 'remove'].includes(action) ? await axios.delete(path, { data: { revision } }) : await axios.post(path, { revision });
      if (sessionRef.current !== sessionId) return false;
      applyConnection(data);
      await getUsers();
      toast.success({ request: 'Connection request sent', accept: 'You are now connected', dismiss: 'Request dismissed', remove: 'Connection removed' }[action]);
      return true;
    } catch (error) {
      if (sessionRef.current === sessionId) { toast.error(error.response?.data?.message || 'Could not update connection'); await getUsers(); }
      return false;
    }
  };
  const updateDisappearingMode = async mode => {
    const peerId = selectedRef.current?._id;
    if (!peerId) return false;
    try {
      const { data } = await axios.put(`/api/messages/conversations/${peerId}/disappearing`, { mode });
      if (sessionRef.current !== userId) return false;
      if (!data.success) throw new Error(data.message);
      applySettings({ peerId, ...data.settings });
      return true;
    } catch (error) { toast.error(error.response?.data?.message || 'Could not update disappearing messages'); return false; }
  };
  return <ChatContext.Provider value={{
    ...thread, messages: mergeMessages(thread.messages, [], removedIds.current, now), users, selectedUser, setSelectedUser, getUsers, getMessages, sendMessage, unseenMessages,
    disappearingMode: settings[selectedPeerId]?.mode || 'off', settingsLoaded: Boolean(settings[selectedPeerId]), updateDisappearingMode, now,
    inboxLoading, inboxError, typingUsers, incomingRequests, outgoingRequests, connectionStates, connectionAction,
    editMessage: (id, text) => mutateMessage('patch', `/api/messages/${id}`, { text }),
    unsendMessage: id => mutateMessage('delete', `/api/messages/${id}`),
    reactToMessage: (id, emoji) => mutateMessage('put', `/api/messages/${id}/reaction`, { emoji }),
  }}>{children}</ChatContext.Provider>;
}
