import {
  ChatMessage,
  ChatRoom,
  College,
  CollegeCode,
  ConditionTag,
  Course,
  DevUser,
  ListingDetail,
  ListingSummary,
  MeetupZone,
  PaymentMode,
  PublicReview,
  PublicUserProfile,
  Transaction,
} from '../types';

const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'http://192.168.100.39:5000').replace(/\/$/, '');

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string
): Promise<T> {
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
    throw new Error(data.error || data.detail || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  requestOtp: (email: string, mode?: 'signup' | 'signin') =>
    request<{ sent: boolean; email: string; expires_in_minutes: number; message: string }>(
      '/api/auth/request-otp',
      { method: 'POST', body: JSON.stringify({ email, mode }) }
    ),

  verifyOtp: (payload: {
    email: string;
    otp: string;
    first_name?: string;
    last_name?: string;
    full_name?: string;
    program_course?: string;
    year_level?: string;
    college_id?: string;
    password?: string;
  }) =>
    request<{ token: string; user: DevUser; is_new_user: boolean }>('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  loginWithPassword: (email: string, password: string) =>
    request<{ token: string; user: DevUser; is_new_user: boolean }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  signupManual: (payload: {
    email: string;
    password: string;
    full_name: string;
    program_course: string;
    year_level: string;
    college_id?: string;
  }) =>
    request<{ submitted: boolean; message: string }>('/api/auth/signup-manual', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  changePassword: (
    payload: { current_password?: string; new_password: string },
    token: string
  ) =>
    request<{ updated: boolean; message: string }>(
      '/api/auth/change-password',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  getMe: (token: string) => request<{ user: DevUser }>('/api/auth/me', {}, token),

  updateQrPh: (qrPhImageUrl: string | null, token: string) =>
    request<{ updated: boolean; qr_ph_image_url: string | null }>(
      '/api/auth/qr-ph',
      { method: 'PATCH', body: JSON.stringify({ qr_ph_image_url: qrPhImageUrl }) },
      token
    ),

  getColleges: () => request<{ colleges: College[] }>('/api/academic/colleges'),

  getCourses: (collegeCode?: CollegeCode) => {
    const qs = collegeCode ? `?college_code=${encodeURIComponent(collegeCode)}` : '';
    return request<{ courses: Course[] }>(`/api/academic/courses${qs}`);
  },

  getListings: (
    params: {
      college_code?: CollegeCode;
      condition_tag?: ConditionTag;
      min_rating?: number;
      seller_id?: string;
      status?: 'available' | 'reserved' | 'sold' | 'flagged';
      limit?: number;
      offset?: number;
    },
    token: string
  ) => {
    const searchParams = new URLSearchParams();
    searchParams.set('limit', String(params.limit ?? 20));
    searchParams.set('offset', String(params.offset ?? 0));
    if (params.college_code) searchParams.set('college_code', params.college_code);
    if (params.condition_tag) searchParams.set('condition_tag', params.condition_tag);
    if (params.min_rating !== undefined) searchParams.set('min_rating', String(params.min_rating));
    if (params.seller_id) searchParams.set('seller_id', params.seller_id);
    if (params.status) searchParams.set('status', params.status);
    return request<{ count: number; listings: ListingSummary[] }>(
      `/api/listings?${searchParams.toString()}`,
      {},
      token
    );
  },

  deleteListing: (listingId: string, token: string) =>
    request<{ deleted: boolean }>(`/api/listings/${listingId}`, { method: 'DELETE' }, token),

  getListingDetail: (listingId: string, token: string) =>
    request<{ listing: ListingDetail }>(`/api/listings/${listingId}`, {}, token),

  getUploadSignature: (token: string) =>
    request<{
      cloud_name: string;
      api_key: string;
      timestamp: number;
      signature: string;
      folder: string;
      allowed_formats: string;
      max_file_size: number;
    }>('/api/listings/upload-signature', { method: 'POST', body: JSON.stringify({}) }, token),

  createListing: (
    payload: {
      title: string;
      description: string;
      price: number;
      quantity?: number;
      condition_tag: ConditionTag;
      college_id?: string | null;
      course_id?: string | null;
      subject_tag?: string | null;
      course_tags?: string[];
      image_url?: string | null;
      image_urls?: string[];
    },
    token: string
  ) =>
    request<{ listing: ListingDetail; ai_processed: boolean; ai_warning: string | null }>(
      '/api/listings',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateListing: (
    listingId: string,
    payload: {
      title?: string;
      description?: string;
      price?: number;
      quantity?: number;
      condition_tag?: ConditionTag;
      college_id?: string | null;
      subject_tag?: string | null;
      course_tags?: string[];
      image_url?: string | null;
      image_urls?: string[];
    },
    token: string
  ) =>
    request<{ listing: ListingDetail; ai_warning: string | null }>(
      `/api/listings/${listingId}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  getPublicUserProfile: (userId: string, token: string) =>
    request<{ profile: PublicUserProfile; listings: ListingSummary[]; reviews: PublicReview[] }>(
      `/api/listings/users/${userId}/profile`,
      {},
      token
    ),

  semanticSearch: (
    payload: {
      query: string;
      college_code?: CollegeCode;
      condition_tag?: ConditionTag;
      min_rating?: number;
      limit?: number;
      offset?: number;
    },
    token: string
  ) =>
    request<{ query: string; count: number; results: ListingSummary[] }>(
      '/api/search',
      { method: 'POST', body: JSON.stringify({ ...payload, limit: payload.limit ?? 20 }) },
      token
    ),

  getChatRooms: (token: string) =>
    request<{ rooms: ChatRoom[] }>('/api/chat/rooms', {}, token),

  createOrGetChatRoom: (listingId: string, token: string) =>
    request<{ room: ChatRoom }>(
      '/api/chat/rooms',
      { method: 'POST', body: JSON.stringify({ listing_id: listingId }) },
      token
    ),

  getRoomMessages: (roomId: string, token: string, limit = 20, offset = 0) =>
    request<{
      messages: ChatMessage[];
      listing_status?: string;
      is_bought?: boolean;
      is_blocked_by_me: boolean;
      is_blocked_by_peer: boolean;
    }>(`/api/chat/rooms/${roomId}/messages?limit=${limit}&offset=${offset}`, {}, token),

  markRoomRead: (roomId: string, token: string) =>
    request<{ marked_read: number }>(`/api/chat/rooms/${roomId}/read`, { method: 'PATCH' }, token),

  deleteChatRoom: (roomId: string, token: string) =>
    request<{ deleted: boolean }>(`/api/chat/rooms/${roomId}`, { method: 'DELETE' }, token),

  unsendMessage: (messageId: string, token: string) =>
    request<{ message: ChatMessage }>(
      `/api/chat/messages/${messageId}/unsend`,
      { method: 'PATCH' },
      token
    ),

  getBlockedUsers: (token: string) =>
    request<{
      blocked_users: {
        user_id: string;
        full_name: string;
        email: string;
        college_code: string | null;
        created_at: string;
      }[];
    }>('/api/chat/blocks', {}, token),

  blockUser: (peerId: string, token: string) =>
    request<{ blocked: boolean }>(`/api/chat/blocks/${peerId}`, { method: 'POST' }, token),

  unblockUser: (peerId: string, token: string) =>
    request<{ blocked: boolean }>(`/api/chat/blocks/${peerId}`, { method: 'DELETE' }, token),

  getTransactions: (token: string) =>
    request<{ transactions: Transaction[] }>('/api/transactions', {}, token),

  createTransaction: (
    payload: { listing_id: string; meetup_zone: MeetupZone; payment_mode: PaymentMode },
    token: string
  ) =>
    request<{ transaction: Transaction }>(
      '/api/transactions',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  confirmTransaction: (transactionId: string, token: string) =>
    request<{ transaction: Transaction }>(
      `/api/transactions/${transactionId}/confirm`,
      { method: 'PATCH', body: JSON.stringify({}) },
      token
    ),

  cancelTransaction: (transactionId: string, token: string) =>
    request<{ transaction: Transaction }>(
      `/api/transactions/${transactionId}/cancel`,
      { method: 'PATCH', body: JSON.stringify({}) },
      token
    ),

  rateTransaction: (
    transactionId: string,
    payload: { score: number; comment?: string; image_urls?: string[]; is_followup?: boolean },
    token: string
  ) =>
    request<{ reviewee_credibility: number | null }>(
      `/api/transactions/${transactionId}/rate`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
};
