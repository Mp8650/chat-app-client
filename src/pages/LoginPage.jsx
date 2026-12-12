import { useContext, useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import Icon from '../components/Icon';
import PasswordField from '../components/PasswordField';
import AuthLayout from '../components/AuthLayout';

export default function LoginPage() {
  const { login } = useContext(AuthContext);
  const [signup, setSignup] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [bio, setBio] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async event => {
    event.preventDefault(); setBusy(true);
    await login(signup ? 'signup' : 'login', { fullName, email, password, bio });
    setBusy(false);
  };
  return <AuthLayout>
    <form className="auth-form" onSubmit={submit}>
      <div className="auth-form-icon"><Icon name="message" size={28} /></div>
      <h2>{signup ? 'Find your people.' : 'Welcome back.'}</h2>
      <p>{signup ? 'Create an account to start your next conversation.' : 'Your conversations are waiting for you.'}</p>
      {signup && <label>Full name<input value={fullName} onChange={event => setFullName(event.target.value)} maxLength={80} autoComplete="name" required /></label>}
      <label>Email<input type="email" value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" required /></label>
      <PasswordField key={signup ? 'signup' : 'login'} id="login-password" value={password} onChange={event => setPassword(event.target.value)} minLength={signup ? 6 : undefined} autoComplete={signup ? 'new-password' : 'current-password'} required />
      {!signup && <Link className="forgot-password-link" to="/forgot-password" state={{ email }}>Forgot password?</Link>}
      {signup && <label>About you <span className="optional">optional</span><textarea value={bio} onChange={event => setBio(event.target.value)} maxLength={300} rows={2} placeholder="A little something about yourself" /></label>}
      <button className="primary-button" disabled={busy}>{busy ? 'Please wait…' : signup ? 'Create account' : 'Log in'}<Icon name="send" size={17} /></button>
      <div className="auth-switch">{signup ? 'Already have an account?' : 'New to QuickChat?'}<button type="button" disabled={busy} onClick={() => { setSignup(value => !value); setPassword(''); }}>{signup ? 'Log in' : 'Sign up'}</button></div>
      <small className="auth-note">Your space for real conversations.</small>
    </form>
  </AuthLayout>;
}
