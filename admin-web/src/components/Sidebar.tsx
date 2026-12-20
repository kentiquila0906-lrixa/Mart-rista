import React from 'react';

export type AdminSection = 'queue' | 'users' | 'registry' | 'audit';

interface Props {
  active: AdminSection;
  onSelect: (section: AdminSection) => void;
}

const NAV_ITEMS: { key: AdminSection; label: string }[] = [
  { key: 'queue', label: 'AI Anomaly & Safety Queue' },
  { key: 'users', label: 'User Governance' },
  { key: 'registry', label: 'NDMU Academic Registry' },
  { key: 'audit', label: 'Audit Logs' },
];

export const Sidebar: React.FC<Props> = ({ active, onSelect }) => (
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
      Phase 5 Dev Mode: OSAS Admin Stub
      <br />
      JWT Lock-In scheduled for Phase 6
    </div>
  </aside>
);
