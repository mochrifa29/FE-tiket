import axios from 'axios';

export interface ShowtimeItem {
  id: string | number;
  movie_id?: string | number;
  movieId?: string | number;
  studio_id?: string | number;
  studioId?: string | number;
  showDate?: string;
  show_date?: string;
  start_time?: string;
  startTime?: string;
  base_price?: number | string;
  basePrice?: number | string;
  price?: number | string;
  studio?: {
    id?: string | number;
    name?: string;
  };
  movie?: {
    id?: string | number;
    title?: string;
  };
}

export interface MovieItem {
  id: string | number;
  title?: string;
  name?: string;
  genre?: string;
  duration_minutes?: number;
  duration?: number;
  rating?: string;
  synopsis?: string;
  description?: string;
  poster_url?: string;
  posterUrl?: string;
  showtimes?: ShowtimeItem[];
}

export interface CreateBookingPayload {
  showtime_id: string;
  seat_ids: string[];
  customer_name?: string;
  customer_email?: string;
  customer_phone?: string;
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000',
  headers: {
    'Content-Type': 'application/json',
  },
});

export function getMovies() {
  return api.get<MovieItem[] | { data: MovieItem[] }>('/movies');
}

export function getMovieShowtimes(movieId: string | number) {
  return api.get<ShowtimeItem[] | { data: ShowtimeItem[] }>(
    `/movies/${movieId}/showtimes`,
  );
}

export function getShowtimes(params: Record<string, string | number> = {}) {
  return api.get<ShowtimeItem[] | { data: ShowtimeItem[] }>('/showtimes', {
    params,
  });
}

export function getShowtimeSeats(showtimeId: string | number) {
  return api.get(`/showtimes/${showtimeId}/seats`);
}

export function getShowtimeDetail(showtimeId: string | number) {
  return api.get(`/showtimes/${showtimeId}`);
}

export function createBooking(payload: {
  showtimeId: string | number;
  seatIds?: Array<string | number>;
  seats?: string[];
  customerName?: string;
  customerEmail?: string;
}) {
  return api.post('/bookings', payload);
}

export function getBookingById(bookingId: string | number) {
  return api.get(`/bookings/${bookingId}`);
}

export type PaymentMethod = 'QRIS' | 'VIRTUAL_ACCOUNT' | 'E_WALLET' | 'DEBIT_CARD' | string;

export interface CreatePaymentPayload {
  booking_id: string;
  payment_method: PaymentMethod;
}

export function createPayment(payload: CreatePaymentPayload) {
  return api.post('/payments', payload);
}

export default api;