import { useCallback, useContext, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import ChatContainer from '../components/ChatContainer';
import RightSidebar from '../components/RightSidebar';
import PhotoViewer from '../components/PhotoViewer';
import Icon from '../components/Icon';
import Avatar from '../components/Avatar';
import { ChatContext } from '../../context/ChatContext';
import { AuthContext } from '../../context/AuthContext';
import useViewportHeight from '../lib/useViewportHeight';
import useMediaQuery from '../lib/useMediaQuery';

export default function HomePage() {
  useViewportHeight();
  const wideScreen = useMediaQuery('(min-width: 1280px)');
  const { selectedUser, setSelectedUser, unseenMessages, messages } = useContext(ChatContext);
  const { authUser, logout } = useContext(AuthContext);
  const [showDetails, setShowDetails] = useState(false);
  const [compose, setCompose] = useState(false);
  const [photoSelection, setPhotoSelection] = useState(null);
  const peerId = selectedUser?._id;
  const viewPhoto = useCallback(messageId => setPhotoSelection({ peerId, messageId }), [peerId]);
  const closePhoto = useCallback(() => setPhotoSelection(null), []);
  const photos = messages.filter(message => message.image && !message.isUnsent);
  const photo = photoSelection?.peerId === peerId ? photos.find(message => message._id === photoSelection.messageId) : null;
  const navigate = useNavigate();
  const closeDetails = useCallback(() => setShowDetails(false), []);
  const toggleDetails = useCallback(() => setShowDetails(value => !value), []);
  const modalDetails = Boolean(selectedUser && showDetails && !wideScreen);
  const unread = Object.values(unseenMessages).reduce((sum, count) => sum + count, 0);
  return <main className={`messenger ${selectedUser ? 'has-conversation' : ''} ${showDetails && selectedUser ? 'has-details' : ''}`}>
    <nav className="nav-rail" aria-label="Main navigation" inert={modalDetails || undefined}>
      <button className="brand-mark" onClick={() => { setSelectedUser(null); setShowDetails(false); }} aria-label="QuickChat inbox">q</button>
      <button className="rail-button selected" aria-label={`Messages, ${unread} unread`} onClick={() => setSelectedUser(null)}><Icon name="message" />{unread > 0 && <span className="rail-badge">{unread > 99 ? '99+' : unread}</span>}</button>
      <div className="rail-bottom">
        <button className="rail-button" onClick={() => navigate('/profile')} aria-label="Edit profile"><Avatar user={authUser} size={28} /></button>
        <button className="rail-button" onClick={logout} aria-label="Log out"><Icon name="logout" /></button>
      </div>
    </nav>
    <Sidebar compose={compose} setCompose={setCompose} inert={modalDetails} />
    <ChatContainer key={selectedUser?._id || 'empty'} showDetails={showDetails} onToggleDetails={toggleDetails} onCompose={() => setCompose(true)} onViewPhoto={viewPhoto} inert={modalDetails} />
    {modalDetails && <div className="details-backdrop" onClick={closeDetails} aria-hidden="true" />}
    {selectedUser && showDetails && <RightSidebar key={peerId} onClose={closeDetails} onViewPhoto={viewPhoto} modal={modalDetails} />}
    {photo && <PhotoViewer photo={photo} photos={photos} onSelect={viewPhoto} onClose={closePhoto} sender={photo.senderId === authUser._id ? authUser : selectedUser} />}
  </main>;
}
