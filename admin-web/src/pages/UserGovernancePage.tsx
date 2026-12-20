import React, { useCallback, useEffect, useState } from 'react';
import { ReasonModal } from '../components/ReasonModal';
import { adminApi, AdminUser } from '../services/adminApi';

type RoleTab = 'student' | 'moderator' | 'admin';

export const UserGovernancePage: React.FC = () => {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [roleTab, setRoleTab] = useState<RoleTab>('student');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalTarget, setModalTarget] = useState<{
    user: AdminUser;
    nextStatus?: 'active' | 'warned' | 'suspended';
    verifyManual?: boolean;
  } | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminApi.getUsers();
      setUsers(res.users);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load NDMU users.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleConfirmStatus = async (reason: string) => {
    if (!modalTarget) return;
    try {
      if (modalTarget.verifyManual) {
        await adminApi.verifyStudentManual(modalTarget.user.user_id, reason);
      } else if (modalTarget.nextStatus) {
        await adminApi.updateUserStatus(modalTarget.user.user_id, modalTarget.nextStatus, reason);
      }
      setModalTarget(null);
      await loadUsers();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not update user.');
    }
  };

  const counts = {
    admin: users.filter((u) => u.role === 'admin').length,
    moderator: users.filter((u) => u.role === 'moderator').length,
    student: users.filter((u) => u.role === 'student').length,
  };

  const filtered = users.filter((u) => {
    if (u.role !== roleTab) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      u.full_name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.college_code || '').toLowerCase().includes(q)
    );
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>User Governance</h2>
          <p>Separate management for Admins, Moderators, and @ndmu.edu.ph Students.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={loadUsers}>
          Refresh Users
        </button>
      </div>

      {error ? <div className="alert-error">{error}</div> : null}

      <div className="chip-row">
        {(
          [
            { key: 'admin', label: `ADMIN (${counts.admin})` },
            { key: 'moderator', label: `MODERATORS (${counts.moderator})` },
            { key: 'student', label: `STUDENTS (${counts.student})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            className={`chip ${roleTab === tab.key ? 'active' : ''}`}
            onClick={() => setRoleTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="card">
        <div className="form-row" style={{ marginBottom: 14 }}>
          <input
            className="input"
            style={{ width: 320 }}
            placeholder={`Search ${roleTab}s by name, email, or college...`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {loading ? (
          <p className="muted">Loading NDMU user directory...</p>
        ) : filtered.length === 0 ? (
          <p className="muted">No accounts in this category.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name / Email</th>
                  <th>College</th>
                  <th>Role</th>
                  <th>Credibility</th>
                  <th>Status</th>
                  <th>Governance Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => (
                  <tr key={u.user_id}>
                    <td>
                      <strong>{u.full_name}</strong>
                      <div className="muted">{u.email}</div>
                      {u.program_course || u.year_level ? (
                        <div className="muted">
                          {[u.program_course, u.year_level].filter(Boolean).join(' • ')}
                        </div>
                      ) : null}
                    </td>
                    <td>
                      <span className="badge badge-green">{u.college_code || 'NDMU'}</span>
                    </td>
                    <td>
                      <span className={`badge ${u.role === 'student' ? 'badge-green' : 'badge-gold'}`}>
                        {u.role.toUpperCase()}
                      </span>
                    </td>
                    <td>
                      <span className="badge badge-gold">★ {u.credibility_score.toFixed(2)}</span>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          u.verification_status === 'pending_admin'
                            ? 'badge-warn'
                            : u.account_status === 'active'
                            ? 'badge-green'
                            : u.account_status === 'warned'
                            ? 'badge-warn'
                            : 'badge-danger'
                        }`}
                      >
                        {u.verification_status === 'pending_admin'
                          ? 'PENDING OSAS VERIFY'
                          : u.account_status.toUpperCase()}
                      </span>
                    </td>
                    <td>
                      {u.role !== 'student' ? (
                        <span className="muted">
                          {u.role === 'admin' ? 'System Admin' : 'OSAS Moderator'}
                        </span>
                      ) : (
                        <div className="btn-row">
                          {u.verification_status === 'pending_admin' ? (
                            <button
                              type="button"
                              className="btn btn-primary"
                              onClick={() => setModalTarget({ user: u, verifyManual: true })}
                            >
                              Verify Student
                            </button>
                          ) : null}
                          {u.account_status !== 'active' ? (
                            <button
                              type="button"
                              className="btn btn-primary"
                              onClick={() => setModalTarget({ user: u, nextStatus: 'active' })}
                            >
                              Reactivate
                            </button>
                          ) : null}
                          {u.account_status !== 'warned' ? (
                            <button
                              type="button"
                              className="btn btn-warn"
                              onClick={() => setModalTarget({ user: u, nextStatus: 'warned' })}
                            >
                              Warn
                            </button>
                          ) : null}
                          {u.account_status !== 'suspended' ? (
                            <button
                              type="button"
                              className="btn btn-danger"
                              onClick={() => setModalTarget({ user: u, nextStatus: 'suspended' })}
                            >
                              Suspend
                            </button>
                          ) : null}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ReasonModal
        open={Boolean(modalTarget)}
        title={
          modalTarget?.verifyManual
            ? `Verify NDMU Student: ${modalTarget.user.full_name}`
            : `Set ${modalTarget?.user.full_name || ''} to ${modalTarget?.nextStatus?.toUpperCase() || ''}`
        }
        description={
          modalTarget?.verifyManual
            ? 'Manually approves this @ndmu.edu.ph student account (fallback when email OTP failed) and logs it to admin_audit_logs.'
            : 'This action updates account access immediately across REST and Socket.io and recalculates credibility.'
        }
        defaultReason={
          modalTarget?.verifyManual
            ? 'Verified NDMU student identity via OSAS manual check'
            : modalTarget?.nextStatus === 'active'
            ? 'Account cleared by OSAS moderator'
            : 'Repeated off-platform contact or listing policy violation'
        }
        confirmLabel={
          modalTarget?.verifyManual ? 'Approve & Verify Student' : `Confirm ${modalTarget?.nextStatus || ''}`
        }
        confirmTone={
          modalTarget?.verifyManual
            ? 'primary'
            : modalTarget?.nextStatus === 'suspended'
            ? 'danger'
            : modalTarget?.nextStatus === 'warned'
            ? 'warn'
            : 'primary'
        }
        onCancel={() => setModalTarget(null)}
        onConfirm={handleConfirmStatus}
      />
    </div>
  );
};
