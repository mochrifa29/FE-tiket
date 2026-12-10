<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import api from '../services/api';

interface SeatItem {
  id: string | number;
  code: string;
  isBooked?: boolean;
  price?: number | string;
}

interface ShowtimeDetail {
  id: string | number;
  movieId?: string | number;
  movie_id?: string | number;
  studioId?: string | number;
  studio_id?: string | number;
  showDate?: string;
  show_date?: string;
  startTime?: string;
  start_time?: string;
  basePrice?: number | string;
  base_price?: number | string;
  price?: number | string;
  movie?: { title?: string; name?: string };
  studio?: { id?: string | number; name?: string };
}

export interface BookingFormPayload {
  showtime_id: string;
  seat_ids: string[];
  customer_name: string;
  customer_email: string;
  customer_phone: string;
}

const route = useRoute();
const router = useRouter();

const showtimeId = computed(() =>
  String(route.params.showtimeId ?? route.params.id ?? '').trim(),
);
const showtime = ref<ShowtimeDetail | null>(null);
const seats = ref<SeatItem[]>([]);
const selectedSeatIds = ref<Array<string | number>>([]);

const customerName = ref('');
const customerEmail = ref('');
const customerPhone = ref('');

const loading = ref(true);
const submitting = ref(false);
const errorMessage = ref('');
const successMessage = ref('');

function formatDate(value?: string) {
  if (!value) return '-';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  const d = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date(value);

  return Number.isNaN(d.getTime())
    ? value
    : d.toLocaleDateString('id-ID', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
}

function formatTime(value?: string) {
  if (!value) return '-';
  const match = /^(\d{2}:\d{2})(?::\d{2})?/.exec(value.trim());
  if (match) return match[1];

  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? value
    : d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

function formatRupiah(value?: number | string) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(value || 0));
}

function getStudioLabel(st: ShowtimeDetail | null) {
  if (!st) return '';
  if (st.studio?.name) return st.studio.name;
  const id = st.studioId ?? st.studio_id;
  return id ? `Studio ${id}` : '';
}

function buildFallbackSeats(): SeatItem[] {
  const rows = ['A', 'B', 'C', 'D', 'E'];
  const cols = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const list: SeatItem[] = [];

  for (const r of rows) {
    for (const c of cols) {
      const code = `${r}${c}`;
      list.push({
        id: code,
        code,
        isBooked: false,
      });
    }
  }
  return list;
}

function normalizeSeats(raw: unknown): SeatItem[] {
  let arr: unknown[] = [];
  if (Array.isArray(raw)) {
    arr = raw;
  } else if (raw && typeof raw === 'object') {
    const obj = raw as { seats?: unknown; data?: unknown };
    if (Array.isArray(obj.seats)) arr = obj.seats;
    else if (Array.isArray(obj.data)) arr = obj.data;
  }

  if (!arr.length) return buildFallbackSeats();

  return arr.map((item, idx) => {
    const s = (item || {}) as Record<string, unknown>;
    const code = String(
      s.code ??
        s.seatCode ??
        s.seat_code ??
        s.label ??
        s.name ??
        `S${idx + 1}`,
    );
    const status = String(s.status ?? '').toLowerCase();
    const isBooked = Boolean(
      s.isBooked ??
        s.is_booked ??
        s.booked ??
        s.occupied ??
        ['booked', 'reserved', 'occupied', 'taken', 'sold'].includes(status),
    );

    return {
      id: (s.id as string | number) ?? code,
      code,
      isBooked,
      price: s.price as number | string | undefined,
    };
  });
}

async function loadBookingData() {
  loading.value = true;
  errorMessage.value = '';
  selectedSeatIds.value = [];

  try {
    try {
      const stRes = await api.get(`/showtimes/${showtimeId.value}`);
      const data = stRes.data;
      showtime.value =
        data && typeof data === 'object' && 'showtime' in data
          ? (data as { showtime: ShowtimeDetail }).showtime
          : data && typeof data === 'object' && 'data' in data
            ? (data as { data: ShowtimeDetail }).data
            : (data as ShowtimeDetail);
    } catch {
      showtime.value = { id: showtimeId.value };
    }

    try {
      const seatRes = await api.get(`/showtimes/${showtimeId.value}/seats`);
      seats.value = normalizeSeats(seatRes.data);
    } catch {
      seats.value = buildFallbackSeats();
    }
  } catch {
    errorMessage.value = 'Gagal memuat data jadwal atau kursi.';
  } finally {
    loading.value = false;
  }
}

function toggleSeat(seat: SeatItem) {
  if (seat.isBooked) return;
  errorMessage.value = '';

  const idx = selectedSeatIds.value.indexOf(seat.id);
  if (idx >= 0) {
    selectedSeatIds.value.splice(idx, 1);
  } else {
    selectedSeatIds.value.push(seat.id);
  }
}

const selectedSeats = computed(() =>
  seats.value.filter((s) => selectedSeatIds.value.includes(s.id)),
);

const ticketPrice = computed(() =>
  Number(
    showtime.value?.basePrice ??
      showtime.value?.base_price ??
      showtime.value?.price ??
      45000,
  ),
);

const totalPrice = computed(() =>
  selectedSeats.value.reduce(
    (sum, seat) => sum + Number(seat.price ?? ticketPrice.value),
    0,
  ),
);

const bookingPayload = computed<BookingFormPayload>(() => ({
  showtime_id: showtimeId.value,
  seat_ids: selectedSeats.value.map((s) => String(s.id).trim()),
  customer_name: customerName.value.trim(),
  customer_email: customerEmail.value.trim(),
  customer_phone: customerPhone.value.trim(),
}));

async function submitBooking() {
  errorMessage.value = '';
  successMessage.value = '';

  if (!selectedSeats.value.length) {
    errorMessage.value = 'Pilih minimal 1 kursi terlebih dahulu.';
    return;
  }

  if (!/^\d+$/.test(bookingPayload.value.showtime_id)) {
    errorMessage.value = 'Parameter showtime_id tidak valid';
    return;
  }

  if (bookingPayload.value.seat_ids.some((id) => !/^\d+$/.test(id))) {
    errorMessage.value =
      'ID kursi tidak valid. Pastikan daftar kursi dimuat dari /showtimes/:id/seats.';
    return;
  }

  submitting.value = true;
  try {
    const bookedIds = [...selectedSeatIds.value];
    const res = await api.post('/bookings', bookingPayload.value);

    const bookingId =
      res.data?.id ?? res.data?.booking?.id ?? res.data?.data?.id ?? '';

    if (bookingId) {
      await router.push({
        name: 'payment',
        params: { bookingId: String(bookingId) },
      });
      return;
    }

    const bookingCode =
      res.data?.booking_code ?? res.data?.booking?.booking_code ?? res.data?.id ?? '';

    successMessage.value = bookingCode
      ? `Pesanan berhasil dibuat! Kode Booking: ${bookingCode}`
      : 'Pesanan berhasil dibuat!';

    seats.value = seats.value.map((s) =>
      bookedIds.includes(s.id) ? { ...s, isBooked: true } : s,
    );
    selectedSeatIds.value = [];
  } catch (err: unknown) {
    const msg = (
      err as { response?: { data?: { message?: string | string[] } } }
    )?.response?.data?.message;
    errorMessage.value = Array.isArray(msg)
      ? msg.join(', ')
      : msg || 'Gagal memproses pesanan.';
  } finally {
    submitting.value = false;
  }
}



onMounted(loadBookingData);
</script>

<template>
  <section class="page">
    <div class="top-bar">
      <RouterLink to="/" class="back-link">← Kembali ke Film</RouterLink>
    </div>

    <h1>Pilih Kursi &amp; Booking</h1>

    <p v-if="loading">Memuat data jadwal dan kursi...</p>

    <template v-else>
      <div v-if="showtime" class="info-card">
        <h2 v-if="showtime.movie?.title || showtime.movie?.name">
          {{ showtime.movie?.title || showtime.movie?.name }}
        </h2>
        <p class="meta">
          Jadwal #{{ showtime.id }}
          <span v-if="getStudioLabel(showtime)">
            • {{ getStudioLabel(showtime) }}
          </span>
          • {{ formatDate(showtime.showDate || showtime.show_date) }} •
          {{ formatTime(showtime.startTime || showtime.start_time) }} •
          Harga/kursi: {{ formatRupiah(ticketPrice) }}
        </p>
      </div>

      <div class="legend">
        <span><i class="box available" /> Tersedia</span>
        <span><i class="box selected" /> Dipilih</span>
        <span><i class="box booked" /> Terpesan</span>
      </div>

      <div class="screen">LAYAR BIOSKOP</div>

      <div class="seat-grid">
        <button
          v-for="seat in seats"
          :key="seat.id"
          type="button"
          class="seat-btn"
          :class="{
            booked: seat.isBooked,
            selected: selectedSeatIds.includes(seat.id),
          }"
          :disabled="seat.isBooked"
          @click="toggleSeat(seat)"
        >
          {{ seat.code }}
        </button>
      </div>

      <form class="summary-card" @submit.prevent="submitBooking">
        <h3>Ringkasan Pesanan</h3>
        <p>
          <strong>Kursi dipilih:</strong>
          {{
            selectedSeats.length
              ? selectedSeats.map((s) => s.code).join(', ')
              : 'Belum ada'
          }}
        </p>
        <p><strong>Total bayar:</strong> {{ formatRupiah(totalPrice) }}</p>

        <div class="form-row">
          <label>
            Nama Pemesan
            <input
              v-model="customerName"
              name="customer_name"
              type="text"
              placeholder="Contoh: Raka Pratama"
            />
          </label>
          <label>
            Email
            <input
              v-model="customerEmail"
              name="customer_email"
              type="email"
              placeholder="raka@example.com"
            />
          </label>
          <label>
            No. HP / Telepon
            <input
              v-model="customerPhone"
              name="customer_phone"
              type="tel"
              placeholder="081234567890"
            />
          </label>
        </div>

        <p v-if="errorMessage" class="error">{{ errorMessage }}</p>
        <p v-if="successMessage" class="success">{{ successMessage }}</p>

        <div class="actions">
          <button
            type="submit"
            class="primary-btn"
            :disabled="submitting || !selectedSeats.length"
          >
            {{ submitting ? 'Memproses...' : 'Pesan' }}
          </button>
          <button
            type="button"
            class="secondary-btn"
            :disabled="submitting"
            @click="router.push('/')"
          >
            Batal
          </button>
        </div>
      </form>
    </template>
  </section>
</template>

<style scoped>
.page {
  padding: 0.5rem 0;
}

.top-bar {
  margin-bottom: 0.75rem;
}

.back-link {
  color: #111827;
  text-decoration: none;
  font-size: 0.9rem;
  font-weight: 500;
}

.info-card,
.summary-card {
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  padding: 1rem;
  margin-bottom: 1rem;
}

.info-card h2,
.summary-card h3 {
  margin: 0 0 0.4rem;
}

.meta {
  margin: 0;
  color: #4b5563;
  font-size: 0.92rem;
}

.legend {
  display: flex;
  gap: 1rem;
  margin-bottom: 0.75rem;
  font-size: 0.85rem;
  color: #374151;
}

.legend span {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.box {
  display: inline-block;
  width: 14px;
  height: 14px;
  border-radius: 3px;
  border: 1px solid #111827;
}

.box.available {
  background: #ffffff;
}

.box.selected {
  background: #111827;
}

.box.booked {
  background: #d1d5db;
  border-color: #9ca3af;
}

.screen {
  text-align: center;
  background: #e5e7eb;
  color: #374151;
  font-weight: 600;
  font-size: 0.8rem;
  letter-spacing: 0.12em;
  padding: 0.45rem;
  border-radius: 6px;
  margin-bottom: 1rem;
}

.seat-grid {
  display: grid;
  grid-template-columns: repeat(10, minmax(38px, 1fr));
  gap: 0.4rem;
  max-width: 620px;
  margin: 0 auto 1.25rem;
  overflow-x: auto;
}

.seat-btn {
  padding: 0.55rem 0.25rem;
  border: 1px solid #111827;
  border-radius: 6px;
  background: #ffffff;
  color: #111827;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
}

.seat-btn:hover:not(:disabled) {
  background: #f3f4f6;
}

.seat-btn.selected {
  background: #111827;
  color: #ffffff;
}

.seat-btn.booked {
  background: #e5e7eb;
  border-color: #9ca3af;
  color: #6b7280;
  cursor: not-allowed;
}

.form-row {
  display: grid;
  gap: 0.75rem;
  margin: 0.75rem 0 1rem;
}

label {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  font-size: 0.88rem;
  font-weight: 500;
}

input {
  padding: 0.5rem 0.65rem;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-size: 0.9rem;
}

.actions {
  display: flex;
  gap: 0.6rem;
}

.primary-btn {
  padding: 0.55rem 1rem;
  border: none;
  border-radius: 6px;
  background: #111827;
  color: #ffffff;
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
}

.primary-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.secondary-btn {
  padding: 0.55rem 0.9rem;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  background: #ffffff;
  color: #111827;
  font-size: 0.9rem;
  cursor: pointer;
}

.error {
  color: #b91c1c;
  font-size: 0.88rem;
}

.success {
  color: #15803d;
  font-size: 0.88rem;
  font-weight: 500;
}
</style>