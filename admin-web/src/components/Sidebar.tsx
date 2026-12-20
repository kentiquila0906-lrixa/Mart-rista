import React from 'react';
import { AdminUser } from '../services/adminApi';

export type AdminSection = 'queue' | 'listings' | 'users' | 'audit';
export type AdminThemeMode = 'system' | 'light' | 'dark';

interface Props {
  active: AdminSection;
  adminUser: AdminUser;
  themeMode: AdminThemeMode;
  onThemeChange: (mode: AdminThemeMode) => void;
  onSelect: (section: AdminSection) => void;
  onSignOut: () => void;
}

// Note: Academic Registry (course codes) is intentionally hidden in UI while preserved in Neon DB
const NAV_ITEMS: { key: AdminSection; label: string }[] = [
  { key: 'queue', label: 'AI Anomaly & Safety Queue' },
  { key: 'listings', label: 'Listings Directory' },
  { key: 'users', label: 'User Governance' },
  { key: 'audit', label: 'Audit Logs' },
];

export const Sidebar: React.FC<Props> = ({
  active,
  adminUser,
  themeMode,
  onThemeChange,
  onSelect,
  onSignOut,
}) => (
  <aside className="sidebar">
    <div className="sidebar-brand">
      <h1>Mart-rista Admin</h1>
      <p>Notre Dame of Marbel University</p>
      <span className="sidebar-pill">OSAS Moderator Portal</span>
    </div>

    <nav className="nav-list">
      {NAV_ITEMS.map((item) => (
        <button
          key={item.key}
          type="button"
          className={`nav-btn ${active === item.key ? 'active' : ''}`}
          onClick={() => onSelect(item.key)}
        >
          {item.label}
        </button>
      ))}
    </nav>

    <div className="sidebar-footer">
      <div className="theme-toggle-row">
        {(['system', 'light', 'dark'] as const).map((m) => (
          <button
            key={m}
            type="button"
            className={`theme-toggle-btn ${themeMode === m ? 'active' : ''}`}
            onClick={() => onThemeChange(m)}
          >
            {m === 'system' ? 'Auto' : m === 'light' ? 'Light' : 'Dark'}
          </button>
        ))}
      </div>

      <div style={{ fontWeight: 700, color: '#ffffff' }}>{adminUser.full_name}</div>
      <div style={{ marginBottom: 10 }}>{adminUser.email}</div>
      <button
        type="button"
        className="btn"
        style={{
          width: '100%',
          background: 'var(--ndmu-green-dark)',
          color: 'var(--ndmu-gold-bright)',
          borderColor: 'var(--ndmu-gold-bright)',
        }}
        onClick={onSignOut}
      >
        Sign Out
      </button>
    </div>
  </aside>
);
