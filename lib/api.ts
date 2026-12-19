import { API_BASE_URL, getImageUrl } from '@/constants/config';

export { getImageUrl };

export type User = { id: number; email: string; role: string; name?: string; phone?: string };

/** Why an authenticated request was refused, so the app can react in one place. */
export type AuthFailure = 'expired' | 'blocked' | 'must_change_password';
let authFailureHandler: ((kind: AuthFailure) => void) | null = null;
/** Registered by AuthProvider: signs out on expired/blocked sessions, sends forced resets to Profile. */
export function setAuthFailureHandler(handler: ((kind: AuthFailure) => void) | null) {
  authFailureHandler = handler;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { token?: string } = {}
): Promise<T> {
  const { token, ...fetchOptions } = options;
  const url = `${API_BASE_URL.replace(/\/$/, '')}${path.startsWith('/') ? path : `/${path}`}`;
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(typeof (fetchOptions.headers as Record<string, string>) === 'object'
      ? (fetchOptions.headers as Record<string, string>)
      : {}),
  };
  if (token) (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
  let res: Response;
  try {
    res = await fetch(url, { ...fetchOptions, headers });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Network request failed';
    throw new Error(`${msg}. URL: ${url}`);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error((data as { message?: string })?.message || res.statusText || 'Request failed') as Error & {
      status?: number;
      data?: unknown;
    };
    err.status = res.status;
    err.data = data;
    if (token && authFailureHandler) {
      const code = (data as { code?: string })?.code;
      if (res.status === 401) authFailureHandler('expired');
      else if (res.status === 403 && code === 'ACCOUNT_BLOCKED') authFailureHandler('blocked');
      else if (res.status === 403 && code === 'MUST_CHANGE_PASSWORD') authFailureHandler('must_change_password');
    }
    throw err;
  }
  return data as T;
}

// Auth
export type LoginResponse = {
  requireOtp?: boolean;
  token?: string;
  user?: User;
  message?: string;
  email?: string;
};
export type SignupBody = { email: string; password: string; name: string; phone: string; role?: 'guest' | 'host' };
export type SignupResponse = { message: string; userId?: number };
export type VerifyBody = { email: string; otp: string };
export type VerifyResponse = { token: string; user: User };

// Listings
export type ListingHostRef = { id: number; name?: string; email?: string; is_primary?: boolean; [key: string]: unknown };

export type Listing = {
  id: number;
  title: string;
  type?: string;
  location?: string;
  price_per_night: number;
  max_guests?: number;
  description?: string;
  image_urls?: string[];
  province_id?: number;
  district_id?: number;
  latitude?: number;
  longitude?: number;
  is_active?: boolean;
  owner_id?: number;
  host_id?: number;
  status?: string;
  disabled_by_admin?: boolean;
  hosts?: ListingHostRef[];
  average_rating?: number;
  review_count?: number;
  province_name?: string;
  district_name?: string;
  [key: string]: unknown;
};
export type ListingsResponse = { listings: Listing[]; total?: number };
export type ListingDetailResponse = Listing;
export type ReviewsResponse = { reviews: unknown[]; total?: number };
export type BlockedDatesResponse = string[] | { blocked_dates?: string[] };
export type CreateListingBody = {
  title: string;
  type: string;
  location: string;
  price_per_night: number;
  max_guests: number;
  description?: string;
  way_to_get_there?: string;
  province_id?: number | null;
  district_id?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  category?: string | null;
  amenities?: string[];
  extra_services?: { name: string; price_npr: number; unit: string; description?: string | null }[];
  image_urls?: string[];
  sections?: Record<string, string>;
};

// Notifications
export type AppNotification = {
  id: number;
  title: string;
  body?: string | null;
  type: string;
  image_url?: string | null;
  related_id?: number | null;
  related_type?: string | null;
  read_at?: string | null;
  created_at: string;
};

// Bookings
export type Booking = {
  id: number;
  listing_id: number;
  guest_id: number;
  check_in: string;
  check_out: string;
  guests: number;
  status: string;
  total_amount?: number;
  message?: string;
  listing?: Listing;
  [key: string]: unknown;
};
export type BookingsResponse = { bookings: Booking[] };

// Favorites / Wishlist (backend returns flat favorite rows, not nested listing)
export type FavoriteRow = { id: number; listing_id: number; listing_title: string; listing_location: string; image_url: string | null };
export type FavoritesResponse = { favorites: FavoriteRow[] };

// Profile
export type Profile = { id: number; email: string; name?: string; phone?: string; role?: string; [key: string]: unknown };

// Provinces
export type Province = { id: number; name: string };
export type District = { id: number; name: string; province_id: number };
export type Municipality = { id: number; name: string };
export type MunicipalitiesResponse = { municipalities: Municipality[] };

// Host
export type HostDashboardResponse = {
  current_user_id?: number;
  listings_count?: number;
  bookings_count?: number;
  earnings?: number;
  earnings_currency?: string;
  listings?: Listing[];
  bookings?: Booking[];
  reviews?: unknown[];
};

// Messages
export type Message = { id: number; booking_id: number; sender_id: number; receiver_id: number; message: string; created_at: string; sender_name?: string; [key: string]: unknown };
export type Conversation = { booking_id: number; listing_title: string; listing_id: number; other_name: string; other_user_id: number; last_message: string | null; last_message_at: string | null; unread_count: number };
export type MessagesListResponse = { conversations: Conversation[] };
export type MessagesThreadResponse = { messages: Message[] };

// Payment
/** A payment page that must be opened with a form POST (NPX), as the API sends it. */
export type RedirectForm = { action: string; method?: string; fields?: Record<string, string> };

export type InitiatePaymentResponse = {
  redirect_url?: string;
  redirect_form?: RedirectForm;
  booking?: Booking;
  reservation_without_payment?: boolean;
  booking_id?: number;
  confirmation_message?: string;
};

export const api = {
  // Auth
  login: (email: string, password: string) =>
    apiRequest<LoginResponse>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  signup: (body: SignupBody) =>
    apiRequest<SignupResponse>('/api/auth/signup', { method: 'POST', body: JSON.stringify(body) }),
  verify: (body: VerifyBody) =>
    apiRequest<VerifyResponse>('/api/auth/verify', { method: 'POST', body: JSON.stringify(body) }),
  resendOtp: (email: string) =>
    apiRequest<{ message: string }>('/api/auth/resend-otp', { method: 'POST', body: JSON.stringify({ email }) }),
  forgotPassword: (email: string) =>
    apiRequest<{ message: string }>('/api/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }),
  resetPassword: (email: string, otp: string, newPassword: string) =>
    apiRequest<{ message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ email, otp, newPassword }),
    }),
  changePassword: (token: string, currentPassword: string, newPassword: string) =>
    apiRequest<{ message: string }>('/api/auth/change-password', {
      token,
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  // Profile
  getProfile: (token: string) => apiRequest<Profile>('/api/profile', { token }),
  updateProfile: (token: string, body: Partial<Profile>) =>
    apiRequest<{ profile: Profile }>('/api/profile', { token, method: 'PATCH', body: JSON.stringify(body) }),

  // Listings
  getHero: () => apiRequest<ListingsResponse>('/api/listings/hero'),
  getFeatured: () => apiRequest<ListingsResponse>('/api/listings/featured'),
  getListings: (params: {
    location?: string;
    title?: string;
    category?: string;
    type?: string;
    minPrice?: number;
    maxPrice?: number;
    guests?: number;
    province_id?: number;
    district_id?: number;
    page?: number;
    limit?: number;
  }) => {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => { if (v != null && v !== '') q.set(k, String(v)); });
    return apiRequest<ListingsResponse>(`/api/listings?${q.toString()}`);
  },
  /** Pass the token on host screens: unapproved listings are visible only to their hosts and admins. */
  getListing: (id: number, token?: string | null) => apiRequest<Listing>(`/api/listings/${id}`, { token: token ?? undefined }),
  getBookingPreview: (
    listingId: number,
    checkIn: string,
    checkOut: string,
    guests?: number,
    extraServices?: { extra_service_id: number; quantity: number }[]
  ) => {
    const params = new URLSearchParams({ check_in: checkIn, check_out: checkOut });
    if (guests != null && guests >= 1) params.set('guests', String(guests));
    if (extraServices?.length) params.set('extra_services', JSON.stringify(extraServices));
    return apiRequest<{
      nights: number;
      guests?: number;
      price_per_night: number;
      subtotal_room: number;
      extra_services_lines?: { name: string; amount: number }[];
      extra_services_total?: number;
      subtotal: number;
      fee_label: string | null;
      fee_amount: number;
      total: number;
      currency: string;
      partial_payment_min_percent?: number;
      payment_methods_available?: { npx?: boolean; himalpay?: boolean };
      available?: boolean;
      unavailable_dates?: string[];
    }>(`/api/listings/${listingId}/booking-preview?${params.toString()}`);
  },
  getListingReviews: (id: number, page?: number) =>
    apiRequest<ReviewsResponse>(`/api/listings/${id}/reviews${page != null ? `?page=${page}` : ''}`),
  getBlockedDates: (id: number, token?: string | null) =>
    apiRequest<{ blocked_dates?: string[] }>(`/api/listings/${id}/blocked-dates`, { token: token ?? undefined }),
  createListing: (token: string, body: CreateListingBody) =>
    apiRequest<{ message: string; listing: Listing }>('/api/listings', { token, method: 'POST', body: JSON.stringify(body) }),
  updateListing: (token: string, id: number, body: Partial<CreateListingBody>) =>
    apiRequest<{ message: string; listing: Listing }>(`/api/listings/${id}`, { token, method: 'PATCH', body: JSON.stringify(body) }),
  setListingStatus: (token: string, id: number, status: 'approved' | 'disabled') =>
    apiRequest<{ message: string; listing: Listing }>(`/api/listings/${id}/status`, { token, method: 'PATCH', body: JSON.stringify({ status }) }),
  uploadListingImages: async (token: string, formData: FormData): Promise<{ urls: string[] }> => {
    const url = `${API_BASE_URL.replace(/\/$/, '')}/api/listings/images`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((data as { message?: string })?.message || 'Upload failed');
    return data as { urls: string[] };
  },

  // Favorites
  getFavorites: (token: string) => apiRequest<FavoritesResponse>('/api/favorites', { token }),
  addFavorite: (token: string, listingId: number) =>
    apiRequest<{ message: string }>('/api/favorites', { token, method: 'POST', body: JSON.stringify({ listing_id: listingId }) }),
  removeFavorite: (token: string, listingId: number) =>
    apiRequest<{ message: string }>(`/api/favorites/${listingId}`, { token, method: 'DELETE' }),

  // Bookings
  getBookings: (token: string) => apiRequest<BookingsResponse>('/api/bookings', { token }),
  createBooking: (token: string, body: { listing_id: number; check_in: string; check_out: string; guests: number; message?: string }) =>
    apiRequest<{ booking: Booking; message?: string }>('/api/bookings', { token, method: 'POST', body: JSON.stringify(body) }),
  initiatePayment: (
    token: string,
    body: {
      listing_id: number;
      check_in: string;
      check_out: string;
      guests: number;
      message?: string;
      extra_services?: { extra_service_id: number; quantity: number }[];
      payment_type?: 'full' | 'partial';
      partial_percent?: number;
      payment_provider?: 'npx' | 'himalpay';
    }
  ) => apiRequest<InitiatePaymentResponse>('/api/bookings/initiate-payment', { token, method: 'POST', body: JSON.stringify(body) }),
  getResumePayment: (token: string, bookingId: number) =>
    apiRequest<InitiatePaymentResponse>(`/api/bookings/${bookingId}/resume-payment`, { token }),
  cancelBookingAsGuest: (token: string, bookingId: number) =>
    apiRequest<{ message: string }>(`/api/bookings/${bookingId}/cancel`, { token, method: 'POST' }),
  updateBookingStatus: (token: string, bookingId: number, status: string) =>
    apiRequest<{ booking?: Booking; message?: string }>(`/api/bookings/${bookingId}`, { token, method: 'PATCH', body: JSON.stringify({ status }) }),

  becomeHost: (token: string) =>
    apiRequest<{ message: string; token?: string; user?: User }>('/api/profile/become-host', { token, method: 'POST', body: '{}' }),

  addCoHost: (
    token: string,
    listingId: number,
    body: {
      email: string;
      name?: string;
      phone?: string;
      bio?: string;
      brief_intro?: string;
      languages_spoken?: string;
      avatar_url?: string;
    }
  ) =>
    apiRequest<{ message: string; user_id?: number }>(`/api/host/listings/${listingId}/hosts`, {
      token,
      method: 'POST',
      body: JSON.stringify(body),
    }),
  removeCoHost: (token: string, listingId: number, userId: number) =>
    apiRequest<{ message: string }>(`/api/host/listings/${listingId}/hosts/${userId}`, { token, method: 'DELETE' }),

  // Provinces
  getProvinces: () => apiRequest<Province[]>('/api/provinces'),
  getDistricts: (provinceId: number) => apiRequest<District[]>(`/api/provinces/${provinceId}/districts`),
  getMunicipalities: async (districtId: number): Promise<MunicipalitiesResponse> => {
    const res = await apiRequest<Municipality[] | { municipalities?: Municipality[] }>(`/api/provinces/districts/${districtId}/municipalities`);
    const raw = Array.isArray(res) ? res : (res?.municipalities ?? []);
    const municipalities: Municipality[] = raw.map((m, i) =>
      typeof m === 'object' && m !== null && 'name' in m
        ? { id: (m as Municipality).id ?? i, name: (m as Municipality).name }
        : { id: i, name: String(m) }
    );
    return { municipalities };
  },

  // Host
  getHostDashboard: (token: string) => apiRequest<HostDashboardResponse>('/api/host/dashboard', { token }),
  getHostReviews: (token: string, page = 1, limit = 50) =>
    apiRequest<{ reviews: unknown[]; total?: number }>(`/api/host/reviews?page=${page}&limit=${limit}`, { token }),

  // Reviews
  createReview: (token: string, body: { booking_id: number; rating: number; title?: string; comment?: string }) =>
    apiRequest<{ message: string; review: unknown }>('/api/reviews', { token, method: 'POST', body: JSON.stringify(body) }),

  // Messages
  getMessages: (token: string) => apiRequest<MessagesListResponse>('/api/messages', { token }),
  getMessagesThread: (token: string, bookingId: number, markRead?: boolean) =>
    apiRequest<MessagesThreadResponse>(`/api/messages/${bookingId}${markRead ? '?mark_read=true' : ''}`, { token }),
  sendMessage: (token: string, body: { booking_id: number; receiver_id: number; message: string }) =>
    apiRequest<{ message: string; created: Message }>('/api/messages', { token, method: 'POST', body: JSON.stringify(body) }),

  // Blocked dates (host)
  blockDates: (token: string, listingId: number, dates: string[]) =>
    apiRequest<{ message: string; blocked_dates?: string[] }>('/api/blocked-dates', {
      token,
      method: 'POST',
      body: JSON.stringify({ listing_id: listingId, dates }),
    }),
  unblockDates: (token: string, listingId: number, dates: string[]) =>
    apiRequest<{ message: string; blocked_dates?: string[] }>('/api/blocked-dates/unblock', {
      token,
      method: 'POST',
      body: JSON.stringify({ listing_id: listingId, dates }),
    }),

  // Settings (optional)
  getBookingFee: () => apiRequest<{ booking_fee?: unknown }>('/api/settings/booking-fee'),

  // News / Blogs
  getNewsFeed: () => apiRequest<{ items?: { id: string; title: string; excerpt?: string; url: string; date?: string; category?: string }[] }>('/api/news/feed'),

  // Videos (YouTube)
  getSettingsLanding: () => apiRequest<{ landing_youtube_url?: string | null }>('/api/settings/landing'),
  getSettingsVideos: () => apiRequest<{ videos: { url: string; title?: string }[] }>('/api/settings/videos'),

  // CMS
  getCmsSections: (place: string) => apiRequest<{ sections: { section_key: string; content: string | null; title?: string | null }[] }>(`/api/cms/sections?place=${encodeURIComponent(place)}`),
  getCmsSection: (key: string) => apiRequest<{ title: string | null; content: string | null }>(`/api/cms/sections/${key}`),

  // Push notifications (Firebase / Expo)
  // In-app notifications (the inbox; same list as the web bell)
  getNotifications: (token: string, limit = 30) =>
    apiRequest<{ notifications: AppNotification[] }>(`/api/notifications?limit=${limit}`, { token }),
  getUnreadNotificationCount: (token: string) =>
    apiRequest<{ count: number }>('/api/notifications/unread-count', { token }),
  markAllNotificationsRead: (token: string) =>
    apiRequest<{ message: string }>('/api/notifications/read-all', { token, method: 'PATCH', body: '{}' }),

  registerPushToken: (token: string, pushToken: string, platform: 'ios' | 'android') =>
    apiRequest<{ message: string }>('/api/notifications/register', {
      token,
      method: 'POST',
      body: JSON.stringify({ token: pushToken, platform }),
    }),
  /**
   * Stops pushes to this phone for the account (sign-out). A plain request that never throws and never
   * triggers the session-expired handling, so signing out stays silent even with an expired session.
   */
  unregisterPushToken: async (token: string, pushToken: string): Promise<void> => {
    try {
      await fetch(`${API_BASE_URL.replace(/\/$/, '')}/api/notifications/unregister`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ token: pushToken }),
      });
    } catch {
      // offline: the server drops the token later if the device stops accepting pushes
    }
  },
};
