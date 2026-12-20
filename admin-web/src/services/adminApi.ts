const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '');

// Seeded NDMU OSAS Moderator UUID for Phase 5 (replaced by Admin JWT login in Phase 6)
const DEV_ADMIN_USER_ID = '33333333-3333-4333-8333-333333333333';

export interface FlaggedListing {
  listing_id: string;
  title: string;
  description: string;
  price: number;
  condition_tag: string;
  image_url: string | null;
  status: string;
  anomaly_score: number;
  anomaly_reason: string | null;
  created_at: string;
  seller_id: string;
  seller_name: string;
  seller_email: string;
  seller_status: string;
  course_code: string | null;
}

export interface SafetyMessage {
  message_id: string;
  room_id: string;
  sender_id: string;
  sender_name: string;
  sender_email: string;
  content: string;
  safety_flagged: boolean;
  created_at: string;
  listing_id: string;
  listing_title: string;
}

export interface AdminUser {
  user_id: string;
  email: string;
  full_name: string;
  student_number: string | null;
  role: 'student' | 'admin';
  credibility_score: number;
  account_status: 'active' | 'warned' | 'suspended';
  created_at: string;
  college_code: string | null;
}

export interface College {
  college_id: string;
  college_code: string;
  college_name: string;
}

export interface Course {
  course_id: string;
  course_code: string;
  course_title: string;
  college_id: string;
  college_code: string;
}

export interface AuditLog {
  log_id: string;
  admin_id: string;
  admin_name: string;
  action_type: string;
  target_type: string;
  target_id: string | null;
  reason: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

async function adminFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'x-dev-user-id': DEV_ADMIN_USER_ID,
      ...(options.headers as Record<string, string>),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const adminApi = {
  getFlaggedListings: () =>
    adminFetch<{ count: number; listings: FlaggedListing[] }>('/api/admin/flagged-listings?limit=50'),

  getSafetyMessages: () =>
    adminFetch<{ count: number; messages: SafetyMessage[] }>('/api/admin/safety-messages?limit=50'),

  moderateListing: (listingId: string, action: 'approve' | 'remove', reason: string) =>
    adminFetch<{ moderated: boolean }>(`/api/admin/listings/${listingId}/moderate`, {
      method: 'PATCH',
      body: JSON.stringify({ action, reason }),
    }),

  getUsers: () =>
    adminFetch<{ count: number; users: AdminUser[] }>('/api/admin/users?limit=50'),

  updateUserStatus: (
    userId: string,
    account_status: 'active' | 'warned' | 'suspended',
    reason: string
  ) =>
    adminFetch<{ user: AdminUser }>(`/api/admin/users/${userId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ account_status, reason }),
    }),

  getColleges: () => adminFetch<{ colleges: College[] }>('/api/academic/colleges'),

  getCourses: (collegeCode?: string) => {
    const qs = collegeCode ? `?college_code=${encodeURIComponent(collegeCode)}` : '';
    return adminFetch<{ courses: Course[] }>(`/api/academic/courses${qs}`);
  },

  createCourse: (payload: { college_id: string; course_code: string; course_title: string }) =>
    adminFetch<{ course: Course }>('/api/admin/courses', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getAuditLogs: () =>
    adminFetch<{ count: number; logs: AuditLog[] }>('/api/admin/audit-logs?limit=50'),
};
