import React, { useCallback, useEffect, useState } from 'react';
import { ReasonModal } from '../components/ReasonModal';
import {
  adminApi,
  FlaggedListing,
  OverviewMetrics,
  SafetyMessage,
  ThreadDetail,
} from '../services/adminApi';

export const AnomalyQueuePage: React.FC = () => {
  const [metrics, setMetrics] = useState<OverviewMetrics | null>(null);
  const [listings, setListings] = useState<FlaggedListing[]>([]);
  const [messages, setMessages] = useState<SafetyMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalTarget, setModalTarget] = useState<{
    listing: FlaggedListing;
    action: 'approve' | 'remove';
  } | null>(null);
  const [threadDetail, setThreadDetail] = useState<ThreadDetail | null>(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [oRes, lRes, mRes] = await Promise.all([
        adminApi.getOverview(),
        adminApi.getFlaggedListings(),
        adminApi.getSafetyMessages(),
      ]);
      setMetrics(oRes.metrics);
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

  const handleConfirmModeration = async (reason: string) => {
    if (!modalTarget) return;
    try {
      await adminApi.moderateListing(modalTarget.listing.listing_id, modalTarget.action, reason);
      setModalTarget(null);
      await loadQueue();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Moderation action failed.');
    }
  };

  const handleOpenThread = async (roomId: string) => {
    setError(null);
    try {
      const detail = await adminApi.getChatThread(roomId);
      setThreadDetail(detail);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not load conversation thread.');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>AI Anomaly & Safety Chat Queue</h2>
          <p>Review Gemini Flash flagged listings and inspect isolated Buyer ↔ Seller chat threads.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={loadQueue}>
          Refresh Queue
        </button>
      </div>

      {metrics ? (
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-label">NDMU Students</div>
            <div className="kpi-value">{metrics.total_students}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Active Listings</div>
            <div className="kpi-value">{metrics.active_listings}</div>
          </div>
          <div className="kpi-card kpi-warn">
            <div className="kpi-label">AI Flagged Queue</div>
            <div className="kpi-value">{metrics.flagged_listings}</div>
          </div>
          <div className="kpi-card kpi-warn">
            <div className="kpi-label">Safety Chat Flags</div>
            <div className="kpi-value">{metrics.safety_flagged_messages}</div>
          </div>
          <div className="kpi-card kpi-gold">
            <div className="kpi-label">Completed Meetups</div>
            <div className="kpi-value">{metrics.completed_meetups}</div>
          </div>
        </div>
      ) : null}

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
                      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                        {item.image_url ? (
                          <img src={item.image_url} alt={item.title} className="thumb-sm" />
                        ) : (
                          <div className="thumb-placeholder">NDMU</div>
                        )}
                        <div>
                          <strong>{item.title}</strong>
                          <div className="muted">
                            PHP {item.price.toFixed(2)} • {item.condition_tag}
                            {item.course_code ? ` • ${item.course_code}` : ''}
                          </div>
                        </div>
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
                          onClick={() => setModalTarget({ listing: item, action: 'approve' })}
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger"
                          onClick={() => setModalTarget({ listing: item, action: 'remove' })}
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
                  <th>Thread</th>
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
                      <div className="muted">{new Date(msg.created_at).toLocaleString()}</div>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => handleOpenThread(msg.room_id)}
                      >
                        View Full Thread
                      </button>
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
          modalTarget?.action === 'approve'
            ? `Approve "${modalTarget.listing.title}"`
            : `Remove "${modalTarget?.listing.title || ''}"`
        }
        description="This decision updates the listing status and writes an entry to admin_audit_logs."
        defaultReason={
          modalTarget?.action === 'approve'
            ? 'Verified legitimate NDMU student item'
            : 'Violates NDMU campus marketplace policy'
        }
        confirmLabel={modalTarget?.action === 'approve' ? 'Approve Listing' : 'Remove Listing'}
        confirmTone={modalTarget?.action === 'approve' ? 'primary' : 'danger'}
        onCancel={() => setModalTarget(null)}
        onConfirm={handleConfirmModeration}
      />

      {threadDetail ? (
        <div className="modal-backdrop" onClick={() => setThreadDetail(null)}>
          <div className="modal-card modal-wide" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div>
                <h3 className="card-title" style={{ marginBottom: 2 }}>
                  Isolated Conversation: {threadDetail.room.listing_title}
                </h3>
                <p className="muted">
                  Buyer: <strong>{threadDetail.room.buyer_name}</strong> ({threadDetail.room.buyer_email}) • Seller:{' '}
                  <strong>{threadDetail.room.seller_name}</strong> ({threadDetail.room.seller_email})
                </p>
              </div>
              <button type="button" className="btn" onClick={() => setThreadDetail(null)}>
                Close
              </button>
            </div>

            <div className="thread-list">
              {threadDetail.messages.map((m) => (
                <div
                  key={m.message_id}
                  className={`thread-bubble ${m.safety_flagged ? 'thread-flagged' : ''}`}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <div>
                      <span className={`badge ${m.sender_side === 'BUYER' ? 'badge-gold' : 'badge-green'}`}>
                        {m.sender_side}
                      </span>{' '}
                      <strong>{m.sender_name}</strong>
                    </div>
                    <span className="muted">{new Date(m.created_at).toLocaleString()}</span>
                  </div>
                  <div>{m.content}</div>
                  {m.safety_flagged ? (
                    <div style={{ marginTop: 6 }}>
                      <span className="badge badge-danger">OFF-PLATFORM CONTACT FLAGGED</span>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
