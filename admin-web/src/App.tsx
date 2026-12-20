import React, { useState } from 'react';
import { AdminSection, Sidebar } from './components/Sidebar';
import { AcademicRegistryPage } from './pages/AcademicRegistryPage';
import { AnomalyQueuePage } from './pages/AnomalyQueuePage';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { UserGovernancePage } from './pages/UserGovernancePage';

export const App: React.FC = () => {
  const [section, setSection] = useState<AdminSection>('queue');

  return (
    <div className="layout">
      <Sidebar active={section} onSelect={setSection} />
      <main className="main">
        {section === 'queue' && <AnomalyQueuePage />}
        {section === 'users' && <UserGovernancePage />}
        {section === 'registry' && <AcademicRegistryPage />}
        {section === 'audit' && <AuditLogsPage />}
      </main>
    </div>
  );
};

export default App;
