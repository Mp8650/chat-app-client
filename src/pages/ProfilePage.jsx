import { useContext, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import { readImage } from '../lib/chat';
import Avatar from '../components/Avatar';
import Icon from '../components/Icon';
import toast from 'react-hot-toast';

export default function ProfilePage() {
  const { authUser, updateProfile } = useContext(AuthContext);
  const [image, setImage] = useState('');
  const [name, setName] = useState(authUser.fullName);
  const [bio, setBio] = useState(authUser.bio || '');
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const navigate = useNavigate();
  const submit = async event => {
    event.preventDefault(); setBusy(true);
    const success = await updateProfile({ fullName: name, bio, ...(image ? { profilePic: image } : {}) });
    setBusy(false);
    if (success) navigate('/');
  };
  return <main className="profile-page"><form className="profile-form" onSubmit={submit}>
    <button className="text-button profile-back" type="button" onClick={() => navigate('/')}><Icon name="back" size={18} />Back to messages</button>
    <h1>Edit profile</h1><p className="muted-text">A little more you.</p>
    <div className="profile-avatar"><Avatar user={{ ...authUser, profilePic: image || authUser.profilePic }} size={88} /><label className="text-button" htmlFor="profile-photo">{reading ? 'Preparing photo…' : 'Change photo'}</label><input id="profile-photo" type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden disabled={busy || reading} onChange={async event => { const file = event.target.files?.[0]; event.target.value = ''; if (!file) return; setReading(true); try { setImage(await readImage(file)); } catch (error) { toast.error(error.message); } finally { setReading(false); } }} /></div>
    <label>Full name<input value={name} maxLength={80} required onChange={event => setName(event.target.value)} /></label>
    <label>Bio<textarea value={bio} maxLength={300} rows={4} onChange={event => setBio(event.target.value)} /><small>{bio.length}/300</small></label>
    <button className="primary-button" disabled={busy || reading}>{busy ? 'Saving…' : 'Save changes'}</button>
  </form></main>;
}
