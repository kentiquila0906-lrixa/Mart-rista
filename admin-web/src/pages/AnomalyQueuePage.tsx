import React, { useCallback, useEffect, useState } from 'react';
import { adminApi, FlaggedListing, SafetyMessage } from '../services/adminApi';

export const AnomalyQueuePage: React.FC = () => {
  const [listings, setListings] = useState<FlaggedListing[]>([]);
  const [messages, setMessages] = useState<SafetyMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [lRes, mRes] = await Promise.all([
        adminApi.getFlaggedListings(),
        adminApi.getSafetyMessages(),
      ]);
      setListings(lRes.listings);
      setMessages(mRes.messages);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load moderation queue.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const handleModerate = async (listingId: string, action: 'approve' | 'remove') => {
    const reason = window.prompt(
      `Enter institutional audit reason to ${action.toUpperCase()} this listing:`,
      action === 'approve' ? 'Verified legitimate NDMU student item' : 'Violates NDMU campus marketplace policy'
    );
    if (!reason || reason.trim().length < 3) return;

    try {
      await adminApi.moderateListing(listingId, action, reason.trim());
      await loadQueue();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Moderation action failed.');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>AI Anomaly & Safety Chat Queue</h2>
          <p>Review Gemini Flash flagged listings and off-platform contact warnings.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={loadQueue}>
          Refresh Queue
        </button>
      </div>

      {error ? <div className="alert-error">{error}</div> : null}

      <div className="card">
        <h3 className="card-title">Gemini Flash Flagged Listings ({listings.length})</h3>
        {loading ? (
          <p className="muted">Loading AI anomaly queue...</p>
        ) : listings.length === 0 ? (
          <p className="muted">No flagged or high-anomaly listings right now.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Listing</th>
                  <th>Seller</th>
                  <th>ML Score</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {listings.map((item) => (
                  <tr key={item.listing_id}>
                    <td>
                      <strong>{item.title}</strong>
                      <div className="muted">
                        PHP {item.price.toFixed(2)} • {item.condition_tag}
                        {item.course_code ? ` • ${item.course_code}` : ''}
                      </div>
                    </td>
                    <td>
                      {item.seller_name}
                      <div className="muted">{item.seller_email}</div>
                    </td>
                    <td>
                      <span className={`badge ${item.anomaly_score >= 0.7 ? 'badge-danger' : 'badge-warn'}`}>
                        {(item.anomaly_score * 100).toFixed(0)}%
                      </span>
                    </td>
                    <td>{item.anomaly_reason || 'Review requested'}</td>
                    <td>
                      <span className="badge badge-danger">{item.status.toUpperCase()}</span>
                    </td>
                    <td>
                      <div className="btn-row">
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => handleModerate(item.listing_id, 'approve')}
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger"
                          onClick={() => handleModerate(item.listing_id, 'remove')}
                        >
                          Remove
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <h3 className="card-title">Safety-Flagged Chat Excerpts ({messages.length})</h3>
        {loading ? (
          <p className="muted">Loading flagged chat excerpts...</p>
        ) : messages.length === 0 ? (
          <p className="muted">No off-platform contact warnings recorded.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Sender</th>
                  <th>Listing</th>
                  <th>Flagged Message Excerpt</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {messages.map((msg) => (
                  <tr key={msg.message_id}>
                    <td>
                      <strong>{msg.sender_name}</strong>
                      <div className="muted">{msg.sender_email}</div>
                    </td>
                    <td>{msg.listing_title}</td>
                    <td>
                      <span className="badge badge-warn">SAFETY FLAGGED</span>
                      <div style={{ marginTop: 4 }}>{msg.content}</div>
                    </td>
                    <td className="muted">{new Date(msg.created_at).toLocaleString()}</td>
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
