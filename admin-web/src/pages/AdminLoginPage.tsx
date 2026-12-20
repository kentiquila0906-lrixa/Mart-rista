import React, { useState } from 'react';
import { adminApi, AdminUser, setAdminToken } from '../services/adminApi';

interface Props {
  onAuthenticated: (admin: AdminUser) => void;
}

const NDMU_EMAIL_REGEX = /^[a-z0-9._%+-]+@ndmu\.edu\.ph$/i;

export const AdminLoginPage: React.FC<Props> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<'password' | 'otp'>('password');
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [email, setEmail] = useState('admin@mart-rista.local');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await adminApi.adminLogin(email.trim().toLowerCase(), password);
      if (res.user.role !== 'admin' && res.user.role !== 'moderator') {
        setError('Access denied: Admin or Moderator privileges required.');
        return;
      }
      setAdminToken(res.token);
      onAuthenticated(res.user);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Admin login failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim().toLowerCase();
    if (!NDMU_EMAIL_REGEX.test(cleaned)) {
      setError('OTP login requires an official @ndmu.edu.ph moderator email.');
      return;
    }

    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const res = await adminApi.requestOtp(cleaned);
      setEmail(cleaned);
      setStep('otp');
      setInfo(res.message);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to send OTP.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedOtp = otp.trim();
    if (!/^\d{6}$/.test(cleanedOtp)) {
      setError('Enter the 6-digit numeric OTP sent to your @ndmu.edu.ph inbox.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const res = await adminApi.verifyOtp(email.trim().toLowerCase(), cleanedOtp);
      if (res.user.role !== 'admin' && res.user.role !== 'moderator') {
        setError('Access denied: This account does not have OSAS Admin/Moderator privileges.');
        return;
      }
      setAdminToken(res.token);
      onAuthenticated(res.user);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        background: 'var(--bg)',
      }}
    >
      <div className="card" style={{ width: '100%', maxWidth: 440, padding: 28 }}>
        <div
          style={{
            background: 'var(--ndmu-green)',
            color: '#fff',
            borderRadius: 10,
            padding: 18,
            marginBottom: 18,
            borderBottom: '3px solid var(--ndmu-gold-bright)',
          }}
        >
          <h1 style={{ fontSize: 20, fontWeight: 800 }}>Mart-rista Admin Portal</h1>
          <p style={{ fontSize: 12, color: '#cbe3d5', marginTop: 4 }}>
            Notre Dame of Marbel University • OSAS Moderation
          </p>
        </div>

        <div className="chip-row" style={{ marginBottom: 16 }}>
          <button
            type="button"
            className={`chip ${mode === 'password' ? 'active' : ''}`}
            onClick={() => {
              setMode('password');
              setError(null);
              setInfo(null);
            }}
          >
            Admin Credentials
          </button>
          <button
            type="button"
            className={`chip ${mode === 'otp' ? 'active' : ''}`}
            onClick={() => {
              setMode('otp');
              setStep('email');
              setError(null);
              setInfo(null);
            }}
          >
            @ndmu.edu.ph OTP
          </button>
        </div>

        {error ? <div className="alert-error">{error}</div> : null}
        {info ? (
          <div
            style={{
              background: 'var(--ndmu-green-soft)',
              color: 'var(--ndmu-green)',
              padding: '10px 12px',
              borderRadius: 8,
              marginBottom: 14,
              fontSize: 13,
            }}
          >
            {info}
          </div>
        ) : null}

        {mode === 'password' ? (
          <form onSubmit={handlePasswordLogin}>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 6 }}>
              Admin Email
            </label>
            <input
              type="email"
              className="input"
              style={{ width: '100%', marginBottom: 12 }}
              placeholder="admin@mart-rista.local"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 6 }}>
              Password
            </label>
            <input
              type="password"
              className="input"
              style={{ width: '100%', marginBottom: 16 }}
              placeholder="Enter admin password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', padding: '11px 14px' }}
              disabled={busy}
            >
              {busy ? 'Signing In...' : 'Sign In as Admin'}
            </button>
          </form>
        ) : step === 'email' ? (
          <form onSubmit={handleRequestOtp}>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 6 }}>
              Moderator @ndmu.edu.ph Email
            </label>
            <input
              type="email"
              className="input"
              style={{ width: '100%', marginBottom: 14 }}
              placeholder="moderator.osas@ndmu.edu.ph"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', padding: '11px 14px' }}
              disabled={busy}
            >
              {busy ? 'Sending OTP...' : 'Send 6-Digit Moderator OTP'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp}>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 6 }}>
              6-Digit Verification Code for {email}
            </label>
            <input
              type="text"
              className="input"
              style={{
                width: '100%',
                marginBottom: 14,
                textAlign: 'center',
                fontSize: 20,
                fontWeight: 800,
                letterSpacing: 6,
              }}
              maxLength={6}
              placeholder="123456"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              required
            />
            <div className="btn-row">
              <button
                type="submit"
                className="btn btn-primary"
                style={{ flex: 1, padding: '11px 14px' }}
                disabled={busy}
              >
                {busy ? 'Verifying...' : 'Verify & Sign In'}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setStep('email');
                  setOtp('');
                  setError(null);
                }}
              >
                Back
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
