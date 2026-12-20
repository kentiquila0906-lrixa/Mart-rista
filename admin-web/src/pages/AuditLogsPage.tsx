import React, { useCallback, useEffect, useState } from 'react';
import { adminApi, AuditLog } from '../services/adminApi';

export const AuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminApi.getAuditLogs();
      setLogs(res.logs);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load audit logs.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const filteredLogs = logs.filter((log) => {
    const q = filter.trim().toLowerCase();
    if (!q) return true;
    return (
      log.action_type.toLowerCase().includes(q) ||
      log.admin_name.toLowerCase().includes(q) ||
      log.target_type.toLowerCase().includes(q) ||
      (log.reason || '').toLowerCase().includes(q)
    );
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Institutional Audit Logs</h2>
          <p>Read-only accountability trail of all NDMU OSAS moderation actions.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={loadLogs}>
          Refresh Logs
        </button>
      </div>

      {error ? <div className="alert-error">{error}</div> : null}

      <div className="card">
        <div className="form-row" style={{ marginBottom: 14 }}>
          <input
            className="input"
            style={{ width: 340 }}
            placeholder="Search by action, moderator, target, or reason..."
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </div>

        {loading ? (
          <p className="muted">Loading audit trail...</p>
        ) : filteredLogs.length === 0 ? (
          <p className="muted">No moderator audit logs recorded yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Moderator</th>
                  <th>Action</th>
                  <th>Target</th>
                  <th>Reason</th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.map((log) => (
                  <tr key={log.log_id}>
                    <td className="muted">{new Date(log.created_at).toLocaleString()}</td>
                    <td>
                      <strong>{log.admin_name}</strong>
                    </td>
                    <td>
                      <span className="badge badge-gold">{log.action_type}</span>
                    </td>
                    <td>
                      {log.target_type}
                      {log.target_id ? <div className="muted">{log.target_id.slice(0, 8)}…</div> : null}
                    </td>
                    <td>{log.reason || '—'}</td>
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
