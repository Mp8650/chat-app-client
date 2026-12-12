import { useContext } from 'react';
import { Navigate, Routes, Route } from 'react-router-dom';
import HomePage from './pages/HomePage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import PasswordRecoveryPage from './pages/PasswordRecoveryPage.jsx';
import { Toaster } from 'react-hot-toast';
import { AuthContext } from '../context/AuthContext.jsx';

export default function App() {
  const { authUser, authLoading, authError } = useContext(AuthContext);
  return <div className="app">
    <Toaster position="top-center" toastOptions={{ style: { background: '#262626', color: '#fff' } }} />
    {authLoading ? <div className="session-screen"><span className="brand-mark">q</span><p>Opening your inbox…</p></div>
      : authError ? <div className="session-screen"><h1>Let’s reconnect</h1><p>{authError}</p><button className="primary-button" onClick={() => window.location.reload()}>Try again</button></div>
      : <Routes>
        <Route path="/" element={authUser ? <HomePage /> : <Navigate to="/login" replace />} />
        <Route path="/login" element={authUser ? <Navigate to="/" replace /> : <LoginPage />} />
        <Route path="/profile" element={authUser ? <ProfilePage /> : <Navigate to="/login" replace />} />
        <Route path="/forgot-password" element={<PasswordRecoveryPage key="forgot" />} />
        <Route path="/reset-password" element={<PasswordRecoveryPage key="reset" reset />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>}
  </div>;
}
