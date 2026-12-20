import React, { useEffect, useState } from 'react';
import { AdminSection, AdminThemeMode, Sidebar } from './components/Sidebar';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AnomalyQueuePage } from './pages/AnomalyQueuePage';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { ListingsMonitorPage } from './pages/ListingsMonitorPage';
import { UserGovernancePage } from './pages/UserGovernancePage';
import { adminApi, AdminUser, clearAdminToken, getAdminToken } from './services/adminApi';

const THEME_KEY = 'mart_rista_admin_theme_v1';

export const App: React.FC = () => {
  const [checking, setChecking] = useState(true);
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [section, setSection] = useState<AdminSection>('queue');
  const [themeMode, setThemeMode] = useState<AdminThemeMode>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system';
  });

  useEffect(() => {
    localStorage.setItem(THEME_KEY, themeMode);
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const apply = () => {
      const resolved = themeMode === 'system' ? (media.matches ? 'dark' : 'light') : themeMode;
      document.documentElement.dataset.theme = resolved;
    };

    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [themeMode]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const token = getAdminToken();
      if (!token) {
        if (mounted) setChecking(false);
        return;
      }
      try {
        const res = await adminApi.getMe();
        if (mounted && (res.user.role === 'admin' || res.user.role === 'moderator')) {
          setAdminUser(res.user);
        } else {
          clearAdminToken();
        }
      } catch {
        clearAdminToken();
      } finally {
        if (mounted) setChecking(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const handleSignOut = () => {
    clearAdminToken();
    setAdminUser(null);
  };

  if (checking) {
    return (
      <div style={{ padding: 40, textAlign: 'center', color: 'var(--ndmu-green)' }}>
        Verifying OSAS moderator session...
      </div>
    );
  }

  if (!adminUser) {
    return <AdminLoginPage onAuthenticated={setAdminUser} />;
  }

  return (
    <div className="layout">
      <Sidebar
        active={section}
        adminUser={adminUser}
        themeMode={themeMode}
        onThemeChange={setThemeMode}
        onSelect={setSection}
        onSignOut={handleSignOut}
      />
      <main className="main">
        {section === 'queue' && <AnomalyQueuePage />}
        {section === 'listings' && <ListingsMonitorPage />}
        {section === 'users' && <UserGovernancePage />}
        {section === 'audit' && <AuditLogsPage />}
      </main>
    </div>
  );
};

export default App;
