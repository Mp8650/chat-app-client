import { mediaUrl } from '../lib/media';
export default function Avatar({ user, size = 48, online = false, ring = false }) {
  const initials = (user?.fullName || '?').split(' ').slice(0, 2).map(part => part[0]).join('');
  return <span className={`avatar ${ring ? 'avatar-ring' : ''}`} style={{ width: size, height: size }}>
    {user?.profilePic ? <img src={mediaUrl(user.profilePic)} alt="" /> : <span className="avatar-initials">{initials}</span>}
    {online && <span className="online-dot" />}
  </span>;
}
