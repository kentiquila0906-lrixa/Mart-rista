const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '');
const TOKEN_STORAGE_KEY = 'mart_rista_admin_jwt_v1';

export function getAdminToken(): string | null {
  return sessionStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setAdminToken(token: string): void {
  sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export function clearAdminToken(): void {
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
}

export interface OverviewMetrics {
  total_students: number;
  active_listings: number;
  flagged_listings: number;
  safety_flagged_messages: number;
  completed_meetups: number;
}

export interface AdminListingRow {
  listing_id: string;
  title: string;
  price: number;
  condition_tag: string;
  image_url: string | null;
  status: string;
  anomaly_score: number;
  anomaly_reason: string | null;
  created_at: string;
  seller_name: string;
  seller_email: string;
  subject_tag: string | null;
  course_code: string | null;
  college_code: string | null;
}

export interface ThreadMessage {
  message_id: string;
  sender_id: string;
  sender_name: string;
  sender_side: 'BUYER' | 'SELLER';
  content: string;
  safety_flagged: boolean;
  created_at: string;
}

export interface ThreadDetail {
  room: {
    room_id: string;
    listing_id: string;
    listing_title: string;
    listing_status: string;
    buyer_name: string;
    buyer_email: string;
    seller_name: string;
    seller_email: string;
  };
  messages: ThreadMessage[];
}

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
  role: 'student' | 'moderator' | 'admin';
  program_course?: string | null;
  year_level?: string | null;
  verification_status?: 'verified' | 'pending_admin';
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
  const token = getAdminToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const adminApi = {
  adminLogin: (email: string, password: string) =>
    adminFetch<{ token: string; user: AdminUser }>('/api/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  requestOtp: (email: string) =>
    adminFetch<{ sent: boolean; message: string }>('/api/auth/request-otp', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  verifyOtp: (email: string, otp: string) =>
    adminFetch<{ token: string; user: AdminUser }>('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ email, otp }),
    }),

  getMe: () => adminFetch<{ user: AdminUser }>('/api/auth/me'),

  getOverview: () => adminFetch<{ metrics: OverviewMetrics }>('/api/admin/overview'),

  getListings: (params: { status?: string; college_code?: string; q?: string } = {}) => {
    const sp = new URLSearchParams();
    sp.set('limit', '50');
    if (params.status) sp.set('status', params.status);
    if (params.college_code) sp.set('college_code', params.college_code);
    if (params.q && params.q.trim()) sp.set('q', params.q.trim());
    return adminFetch<{ count: number; listings: AdminListingRow[] }>(
      `/api/admin/listings?${sp.toString()}`
    );
  },

  getChatThread: (roomId: string) =>
    adminFetch<ThreadDetail>(`/api/admin/chat-rooms/${roomId}/thread`),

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

  verifyStudentManual: (userId: string, reason: string) =>
    adminFetch<{ user: AdminUser }>(`/api/admin/users/${userId}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ reason }),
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
