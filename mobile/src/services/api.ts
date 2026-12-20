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
  Transaction,
} from '../types';

const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'http://192.168.100.39:5000').replace(/\/$/, '');

async function request<T>(
  path: string,
  options: RequestInit = {},
  devUserId?: string
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (devUserId) {
    headers['x-dev-user-id'] = devUserId;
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
  getColleges: () => request<{ colleges: College[] }>('/api/academic/colleges'),

  getCourses: (collegeCode?: CollegeCode) => {
    const qs = collegeCode ? `?college_code=${encodeURIComponent(collegeCode)}` : '';
    return request<{ courses: Course[] }>(`/api/academic/courses${qs}`);
  },

  getDevUsers: () => request<{ users: DevUser[] }>('/api/academic/dev-users'),

  getListings: (
    params: {
      college_code?: CollegeCode;
      condition_tag?: ConditionTag;
      limit?: number;
      offset?: number;
    },
    devUserId: string
  ) => {
    const searchParams = new URLSearchParams();
    searchParams.set('limit', String(params.limit ?? 20));
    searchParams.set('offset', String(params.offset ?? 0));
    if (params.college_code) searchParams.set('college_code', params.college_code);
    if (params.condition_tag) searchParams.set('condition_tag', params.condition_tag);
    return request<{ count: number; listings: ListingSummary[] }>(
      `/api/listings?${searchParams.toString()}`,
      {},
      devUserId
    );
  },

  getListingDetail: (listingId: string, devUserId: string) =>
    request<{ listing: ListingDetail }>(`/api/listings/${listingId}`, {}, devUserId),

  getUploadSignature: (devUserId: string) =>
    request<{
      cloud_name: string;
      api_key: string;
      timestamp: number;
      signature: string;
      folder: string;
      allowed_formats: string;
      max_file_size: number;
    }>('/api/listings/upload-signature', { method: 'POST', body: JSON.stringify({}) }, devUserId),

  createListing: (
    payload: {
      title: string;
      description: string;
      price: number;
      condition_tag: ConditionTag;
      course_id?: string | null;
      image_url?: string | null;
    },
    devUserId: string
  ) =>
    request<{ listing: ListingDetail; ai_processed: boolean; ai_warning: string | null }>(
      '/api/listings',
      { method: 'POST', body: JSON.stringify(payload) },
      devUserId
    ),

  semanticSearch: (
    payload: {
      query: string;
      college_code?: CollegeCode;
      condition_tag?: ConditionTag;
      limit?: number;
      offset?: number;
    },
    devUserId: string
  ) =>
    request<{ query: string; count: number; results: ListingSummary[] }>(
      '/api/search',
      { method: 'POST', body: JSON.stringify({ ...payload, limit: payload.limit ?? 20 }) },
      devUserId
    ),

  getChatRooms: (devUserId: string) =>
    request<{ rooms: ChatRoom[] }>('/api/chat/rooms', {}, devUserId),

  createOrGetChatRoom: (listingId: string, devUserId: string) =>
    request<{ room: ChatRoom }>(
      '/api/chat/rooms',
      { method: 'POST', body: JSON.stringify({ listing_id: listingId }) },
      devUserId
    ),

  getRoomMessages: (roomId: string, devUserId: string, limit = 20, offset = 0) =>
    request<{ messages: ChatMessage[] }>(
      `/api/chat/rooms/${roomId}/messages?limit=${limit}&offset=${offset}`,
      {},
      devUserId
    ),

  getTransactions: (devUserId: string) =>
    request<{ transactions: Transaction[] }>('/api/transactions', {}, devUserId),

  createTransaction: (
    payload: { listing_id: string; meetup_zone: MeetupZone; payment_mode: PaymentMode },
    devUserId: string
  ) =>
    request<{ transaction: Transaction }>(
      '/api/transactions',
      { method: 'POST', body: JSON.stringify(payload) },
      devUserId
    ),

  confirmTransaction: (transactionId: string, devUserId: string) =>
    request<{ transaction: Transaction }>(
      `/api/transactions/${transactionId}/confirm`,
      { method: 'PATCH', body: JSON.stringify({}) },
      devUserId
    ),

  cancelTransaction: (transactionId: string, devUserId: string) =>
    request<{ transaction: Transaction }>(
      `/api/transactions/${transactionId}/cancel`,
      { method: 'PATCH', body: JSON.stringify({}) },
      devUserId
    ),

  rateTransaction: (
    transactionId: string,
    payload: { score: number; comment?: string },
    devUserId: string
  ) =>
    request<{ reviewee_credibility: number | null }>(
      `/api/transactions/${transactionId}/rate`,
      { method: 'POST', body: JSON.stringify(payload) },
      devUserId
    ),
};
