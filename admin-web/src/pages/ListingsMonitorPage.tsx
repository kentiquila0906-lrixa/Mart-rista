import React, { useCallback, useEffect, useState } from 'react';
import { ReasonModal } from '../components/ReasonModal';
import { adminApi, AdminListingRow } from '../services/adminApi';

const COLLEGES = ['CEAC', 'CAS', 'CBGA', 'CED', 'CHS'];
const STATUSES = ['available', 'reserved', 'sold', 'flagged'];

export const ListingsMonitorPage: React.FC = () => {
  const [listings, setListings] = useState<AdminListingRow[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [collegeFilter, setCollegeFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalTarget, setModalTarget] = useState<{
    listing: AdminListingRow;
    action: 'approve' | 'remove';
  } | null>(null);

  const loadListings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminApi.getListings({
        status: statusFilter || undefined,
        college_code: collegeFilter || undefined,
        q: search || undefined,
      });
      setListings(res.listings);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load listings.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, collegeFilter, search]);

  useEffect(() => {
    loadListings();
  }, [loadListings]);

  const handleConfirmModeration = async (reason: string) => {
    if (!modalTarget) return;
    try {
      await adminApi.moderateListing(modalTarget.listing.listing_id, modalTarget.action, reason);
      setModalTarget(null);
      await loadListings();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Moderation failed.');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Listings Directory</h2>
          <p>Filter, inspect, and moderate all incoming and active NDMU marketplace listings.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={loadListings}>
          Refresh
        </button>
      </div>

      {error ? <div className="alert-error">{error}</div> : null}

      <div className="card">
        <div className="form-row" style={{ marginBottom: 12 }}>
          <input
            className="input"
            style={{ width: 280 }}
            placeholder="Search by listing title or seller..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="input"
            value={collegeFilter}
            onChange={(e) => setCollegeFilter(e.target.value)}
          >
            <option value="">All Colleges</option>
            {COLLEGES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            className="input"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.toUpperCase()}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <p className="muted">Loading listings...</p>
        ) : listings.length === 0 ? (
          <p className="muted">No listings match the selected filters.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Academic Tag</th>
                  <th>Seller</th>
                  <th>Price</th>
                  <th>Status / AI</th>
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
                          <div className="muted">{item.condition_tag}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="badge badge-green">{item.college_code || 'COMMUNITY'}</span>
                      {item.course_code ? (
                        <div className="muted" style={{ marginTop: 2 }}>
                          {item.course_code}
                        </div>
                      ) : null}
                    </td>
                    <td>
                      {item.seller_name}
                      <div className="muted">{item.seller_email}</div>
                    </td>
                    <td>
                      <strong>PHP {item.price.toFixed(2)}</strong>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          item.status === 'flagged'
                            ? 'badge-danger'
                            : item.status === 'sold'
                            ? 'badge-gold'
                            : 'badge-green'
                        }`}
                      >
                        {item.status.toUpperCase()}
                      </span>
                      <div className="muted" style={{ marginTop: 2 }}>
                        AI Score: {(item.anomaly_score * 100).toFixed(0)}%
                      </div>
                    </td>
                    <td>
                      <div className="btn-row">
                        {item.status === 'flagged' ? (
                          <button
                            type="button"
                            className="btn btn-primary"
                            onClick={() => setModalTarget({ listing: item, action: 'approve' })}
                          >
                            Approve
                          </button>
                        ) : null}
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

      <ReasonModal
        open={Boolean(modalTarget)}
        title={
          modalTarget?.action === 'approve'
            ? `Approve "${modalTarget.listing.title}"`
            : `Remove "${modalTarget?.listing.title || ''}"`
        }
        description="This moderation decision will be recorded in the NDMU institutional audit log."
        defaultReason={
          modalTarget?.action === 'approve'
            ? 'Verified legitimate NDMU student item'
            : 'Violates NDMU campus marketplace guidelines'
        }
        confirmLabel={modalTarget?.action === 'approve' ? 'Approve Listing' : 'Remove Listing'}
        confirmTone={modalTarget?.action === 'approve' ? 'primary' : 'danger'}
        onCancel={() => setModalTarget(null)}
        onConfirm={handleConfirmModeration}
      />
    </div>
  );
};
