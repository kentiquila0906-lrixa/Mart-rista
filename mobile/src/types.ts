export type CollegeCode = 'CEAC' | 'CAS' | 'CBGA' | 'CED' | 'CHS';
export type ConditionTag = 'Brand New' | 'Like New' | 'Good' | 'Fair';
export type MeetupZone = 'Library Lobby' | 'Main Gate Guardhouse' | 'Student Center';
export type PaymentMode = 'Cash on Meetup' | 'QR Ph';

export interface College {
  college_id: string;
  college_code: CollegeCode;
  college_name: string;
}

export interface Course {
  course_id: string;
  course_code: string;
  course_title: string;
  college_id: string;
  college_code: CollegeCode;
}

export interface DevUser {
  user_id: string;
  email: string;
  full_name: string;
  first_name?: string | null;
  last_name?: string | null;
  program_course?: string | null;
  year_level?: string | null;
  role: 'student' | 'admin';
  credibility_score: number;
  account_status: 'active' | 'warned' | 'suspended';
  verification_status?: 'verified' | 'pending_admin';
  has_password?: boolean;
  qr_ph_image_url?: string | null;
  college_code: CollegeCode | null;
}

export interface ListingSummary {
  listing_id: string;
  title: string;
  price: number;
  quantity?: number;
  condition_tag: ConditionTag;
  image_url: string | null;
  image_urls?: string[];
  seller_id: string;
  credibility_score: number;
  subject_tag?: string | null;
  college_id?: string | null;
  course_code?: string | null;
  college_code?: CollegeCode | null;
  status?: string;
  similarity_score?: number;
  created_at?: string;
}

export interface ListingDetail extends ListingSummary {
  description: string;
  college_id?: string | null;
  course_id: string | null;
  course_title?: string | null;
  seller_name: string;
  seller_qr_ph_url?: string | null;
  status: string;
}

export interface PublicUserProfile {
  user_id: string;
  full_name: string;
  program_course?: string | null;
  year_level?: string | null;
  college_code?: CollegeCode | null;
  college_name?: string | null;
  credibility_score: number;
  created_at: string;
}

export interface PublicReview {
  rating_id: string;
  transaction_id: string;
  score: number;
  comment: string | null;
  image_urls: string[];
  is_followup: boolean;
  created_at: string;
  reviewer_name: string;
  listing_title: string;
}

export interface ChatRoom {
  room_id: string;
  listing_id: string;
  buyer_id: string;
  seller_id: string;
  created_at: string;
  listing_title?: string;
  listing_price?: number;
  listing_image_url?: string | null;
  listing_status?: string;
  is_bought?: boolean;
  buyer_name?: string;
  seller_name?: string;
  peer_id?: string;
  peer_name?: string;
  last_message?: string | null;
  last_message_sender_id?: string | null;
  last_message_at?: string | null;
  last_message_unsent?: boolean;
  unread_count?: number;
  flagged_count?: number;
  is_blocked_by_me?: boolean;
  is_blocked_by_peer?: boolean;
}

export interface ChatMessage {
  message_id: string;
  room_id: string;
  sender_id: string;
  sender_name: string;
  content: string;
  safety_flagged: boolean;
  delivered_at?: string | null;
  read_at?: string | null;
  unsent_at?: string | null;
  created_at: string;
  local_status?: 'sending' | 'not_sent';
}

export interface SafetyWarningEvent {
  room_id: string;
  message_id: string;
  categories: string[];
  warning: string;
}

export interface Transaction {
  transaction_id: string;
  listing_id: string;
  buyer_id: string;
  seller_id: string;
  meetup_zone: MeetupZone;
  payment_mode: PaymentMode;
  buyer_confirmed: boolean;
  seller_confirmed: boolean;
  status: 'pending' | 'completed' | 'cancelled';
  created_at: string;
  completed_at?: string | null;
  listing_title?: string;
  listing_price?: number;
  has_initial_review?: boolean;
  has_followup_review?: boolean;
}
