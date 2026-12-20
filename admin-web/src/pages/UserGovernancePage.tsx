import React, { useCallback, useEffect, useState } from 'react';
import { adminApi, AdminUser } from '../services/adminApi';

export const UserGovernancePage: React.FC = () => {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

  const handleStatusChange = async (
    user: AdminUser,
    nextStatus: 'active' | 'warned' | 'suspended'
  ) => {
    const reason = window.prompt(
      `Audit reason for setting ${user.full_name} to "${nextStatus}":`,
      nextStatus === 'active'
        ? 'Account cleared by OSAS moderator'
        : 'Repeated off-platform contact or listing policy violation'
    );
    if (!reason || reason.trim().length < 3) return;

    try {
      await adminApi.updateUserStatus(user.user_id, nextStatus, reason.trim());
      await loadUsers();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not update user status.');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>User Governance</h2>
          <p>Manage @ndmu.edu.ph student accounts, credibility scores, and moderation sanctions.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={loadUsers}>
          Refresh Users
        </button>
      </div>

      {error ? <div className="alert-error">{error}</div> : null}

      <div className="card">
        {loading ? (
          <p className="muted">Loading NDMU user directory...</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Student / Moderator</th>
                  <th>College</th>
                  <th>Role</th>
                  <th>Credibility</th>
                  <th>Status</th>
                  <th>Governance Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.user_id}>
                    <td>
                      <strong>{u.full_name}</strong>
                      <div className="muted">{u.email}</div>
                    </td>
                    <td>
                      <span className="badge badge-green">{u.college_code || 'NDMU'}</span>
                    </td>
                    <td>{u.role.toUpperCase()}</td>
                    <td>
                      <span className="badge badge-gold">★ {u.credibility_score.toFixed(2)}</span>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          u.account_status === 'active'
                            ? 'badge-green'
                            : u.account_status === 'warned'
                            ? 'badge-warn'
                            : 'badge-danger'
                        }`}
                      >
                        {u.account_status.toUpperCase()}
                      </span>
                    </td>
                    <td>
                      {u.role === 'admin' ? (
                        <span className="muted">Moderator Account</span>
                      ) : (
                        <div className="btn-row">
                          {u.account_status !== 'active' ? (
                            <button
                              type="button"
                              className="btn btn-primary"
                              onClick={() => handleStatusChange(u, 'active')}
                            >
                              Reactivate
                            </button>
                          ) : null}
                          {u.account_status !== 'warned' ? (
                            <button
                              type="button"
                              className="btn btn-warn"
                              onClick={() => handleStatusChange(u, 'warned')}
                            >
                              Warn
                            </button>
                          ) : null}
                          {u.account_status !== 'suspended' ? (
                            <button
                              type="button"
                              className="btn btn-danger"
                              onClick={() => handleStatusChange(u, 'suspended')}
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
    </div>
  );
};
