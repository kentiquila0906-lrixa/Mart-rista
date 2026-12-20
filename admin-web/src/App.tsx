import React, { useEffect, useState } from 'react';
import { AdminSection, Sidebar } from './components/Sidebar';
import { AcademicRegistryPage } from './pages/AcademicRegistryPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AnomalyQueuePage } from './pages/AnomalyQueuePage';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { ListingsMonitorPage } from './pages/ListingsMonitorPage';
import { UserGovernancePage } from './pages/UserGovernancePage';
import { adminApi, AdminUser, clearAdminToken, getAdminToken } from './services/adminApi';

export const App: React.FC = () => {
  const [checking, setChecking] = useState(true);
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [section, setSection] = useState<AdminSection>('queue');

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
        if (mounted && res.user.role === 'admin') {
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
        onSelect={setSection}
        onSignOut={handleSignOut}
      />
      <main className="main">
        {section === 'queue' && <AnomalyQueuePage />}
        {section === 'listings' && <ListingsMonitorPage />}
        {section === 'users' && <UserGovernancePage />}
        {section === 'registry' && <AcademicRegistryPage />}
        {section === 'audit' && <AuditLogsPage />}
      </main>
    </div>
  );
};

export default App;
