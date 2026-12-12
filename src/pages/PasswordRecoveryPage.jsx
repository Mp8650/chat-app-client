import { useContext, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import AuthLayout from '../components/AuthLayout';
import PasswordField from '../components/PasswordField';
import Icon from '../components/Icon';

export default function PasswordRecoveryPage({ reset = false }) {
  const { axios, logout } = useContext(AuthContext);
  const location = useLocation();
  const token = location.hash.slice(1);
  const [email, setEmail] = useState(location.state?.email || '');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const validToken = /^[a-f0-9]{64}$/.test(token);

  const submit = async event => {
    event.preventDefault();
    setError('');
    if (reset && password !== confirmation) { setError('Your passwords do not match.'); return; }
    setBusy(true);
    try {
      const { data } = await axios.post(reset ? '/api/auth/reset-password' : '/api/auth/forgot-password', reset ? { token, password } : { email });
      if (!data.success) throw new Error(data.message);
      if (reset) { logout(); setPassword(''); setConfirmation(''); }
      setPreviewUrl(data.developmentResetUrl || '');
      setDone(true);
    } catch (failure) {
      setError(failure.response?.data?.message || failure.message || 'Could not connect. Please try again.');
    } finally { setBusy(false); }
  };

  return <AuthLayout>
    <form className="auth-form recovery-form" onSubmit={submit}>
      <div className="auth-form-icon"><Icon name={done && reset ? 'check' : 'settings'} size={28} /></div>
      <h2>{done ? reset ? 'Password updated.' : previewUrl ? 'Reset your password.' : 'Check your email.' : reset ? 'A fresh start.' : 'Forgot password?'}</h2>
      <p>{done ? reset ? 'You can now log in with your new password. Your other sessions have been signed out.' : previewUrl ? 'Open the local reset link below to choose a new password. The link expires in 15 minutes.' : 'If an account exists for that email, a reset link has been sent. The link expires in 15 minutes.' : reset ? 'Choose a new password for your QuickChat account.' : 'Enter your account email and we’ll help you reset your password.'}</p>
      {error && <div className="auth-feedback error" role="alert">{error}</div>}
      {done ? <>
        {previewUrl && <div className="auth-feedback local-reset" role="status"><strong>Local testing</strong><p>Email delivery isn’t configured on this device. Use the reset link below.</p><a href={previewUrl}>Open reset link<Icon name="send" size={15} /></a></div>}
        {reset ? <Link className="primary-button" to="/login" replace>Back to log in</Link>
          : <button type="button" className="primary-button" onClick={() => { setDone(false); setPreviewUrl(''); }}>Send another link</button>}
      </> : reset ? validToken ? <>
        <PasswordField id="reset-password" label="New password" value={password} onChange={event => { setPassword(event.target.value); setError(''); }} minLength={6} autoComplete="new-password" disabled={busy} required />
        <PasswordField id="confirm-password" label="Confirm password" value={confirmation} onChange={event => { setConfirmation(event.target.value); setError(''); }} minLength={6} autoComplete="new-password" disabled={busy} required />
        <span className="password-help">Use at least 6 characters.</span>
        <button className="primary-button" disabled={busy}>{busy ? 'Updating…' : 'Update password'}<Icon name="check" size={18} /></button>
      </> : <div className="auth-feedback error" role="alert">This reset link is missing or invalid. Request a new link below.</div>
        : <>
          <label htmlFor="reset-email">Email<input id="reset-email" type="email" value={email} onChange={event => setEmail(event.target.value)} maxLength={254} autoComplete="email" disabled={busy} required /></label>
          <button className="primary-button" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}<Icon name="send" size={17} /></button>
        </>}
      {reset && !done && <Link className="recovery-new-link text-button" to="/forgot-password">Request a new reset link</Link>}
      {!(reset && done) && <Link className="recovery-back text-button" to="/login"><Icon name="back" size={16} />Back to log in</Link>}
    </form>
  </AuthLayout>;
}
