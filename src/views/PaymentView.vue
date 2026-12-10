<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import {
  createPayment,
  getBookingById,
  type PaymentMethod,
} from '../services/api';

interface SeatSummary {
  seat_id?: string;
  seat_code?: string;
  row_label?: string;
  seat_number?: number | string;
}

interface BookingDetail {
  id: string;
  booking_code?: string;
  showtime_id?: string;
  customer_name?: string;
  customer_email?: string;
  customer_phone?: string;
  status?: string;
  total_seats?: number;
  subtotal_amount?: number;
  admin_fee?: number;
  total_amount?: number;
  expires_at?: string;
  seats?: SeatSummary[];
  showtime?: {
    showDate?: string;
    show_date?: string;
    startTime?: string;
    start_time?: string;
    movie?: { title?: string; name?: string };
    studio?: { name?: string };
  };
}

const route = useRoute();
const router = useRouter();

const bookingId = computed(() =>
  String(route.params.bookingId ?? route.params.id ?? '').trim(),
);

const booking = ref<BookingDetail | null>(null);
const paymentMethod = ref<PaymentMethod>('QRIS');
const paidMethod = ref<PaymentMethod | ''>('');
const loading = ref(true);
const paying = ref(false);
const errorMessage = ref('');
const successMessage = ref('');

function formatRupiah(value?: number | string) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(value || 0));
}

function formatDateTime(value?: string) {
  if (!value) return '-';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? value
    : d.toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
}

async function loadBooking() {
  loading.value = true;
  errorMessage.value = '';
  successMessage.value = '';

  if (!bookingId.value) {
    errorMessage.value = 'ID booking tidak ditemukan.';
    loading.value = false;
    return;
  }

  try {
    const res = await getBookingById(bookingId.value);
    const raw = res.data;
    booking.value =
      raw && typeof raw === 'object' && 'data' in raw
        ? (raw as { data: BookingDetail }).data
        : (raw as BookingDetail);
  } catch (err: unknown) {
    const msg = (
      err as { response?: { data?: { message?: string | string[] } } }
    )?.response?.data?.message;
    errorMessage.value = Array.isArray(msg)
      ? msg.join(', ')
      : msg || 'Gagal memuat detail pesanan.';
  } finally {
    loading.value = false;
  }
}

async function confirmPayment() {
  if (!booking.value) return;

  paying.value = true;
  errorMessage.value = '';
  successMessage.value = '';

  try {
    const res = await createPayment({
      booking_id: String(booking.value.id),
      payment_method: paymentMethod.value,
    });

    const data = res.data || {};
    const updatedStatus =
      data.status ??
      data.booking?.status ??
      data.payment?.status ??
      'PAID';

    booking.value = {
      ...booking.value,
      status: updatedStatus,
    };
    paidMethod.value = paymentMethod.value;

    const paymentCode =
      data.payment_code ?? data.payment?.payment_code ?? data.id ?? '';

    successMessage.value = paymentCode
      ? `Pembayaran berhasil (${paymentCode}) - Status: ${updatedStatus}`
      : `Pembayaran berhasil - Status: ${updatedStatus}`;
  } catch (err: unknown) {
    const msg = (
      err as { response?: { data?: { message?: string | string[] } } }
    )?.response?.data?.message;
    errorMessage.value = Array.isArray(msg)
      ? msg.join(', ')
      : msg || 'Gagal memproses pembayaran.';
  } finally {
    paying.value = false;
  }
}

const seatCodesText = computed(() => {
  const list = booking.value?.seats || [];
  if (!list.length) return '-';
  return list
    .map(
      (s) =>
        s.seat_code ||
        `${s.row_label ?? ''}${s.seat_number ?? ''}` ||
        s.seat_id ||
        '-',
    )
    .join(', ');
});

const isPaid = computed(
  () => String(booking.value?.status || '').toUpperCase() === 'PAID',
);

onMounted(loadBooking);
</script>

<template>
  <section class="page">
    <div class="top-bar">
      <RouterLink to="/" class="back-link">← Kembali ke Film</RouterLink>
    </div>

    <h1>Pembayaran Tiket</h1>

    <p v-if="loading">Memuat detail pesanan...</p>
    <p v-else-if="errorMessage && !booking" class="error">{{ errorMessage }}</p>

    <template v-else-if="booking">
      <div class="card">
        <div class="card-header">
          <div>
            <p class="code">
              Kode Booking:
              <strong>{{ booking.booking_code || `#${booking.id}` }}</strong>
            </p>
            <h2 v-if="booking.showtime?.movie?.title || booking.showtime?.movie?.name">
              {{ booking.showtime?.movie?.title || booking.showtime?.movie?.name }}
            </h2>
          </div>
          <span class="status-badge" :class="{ paid: isPaid }">
            {{ booking.status || 'PENDING_VERIFICATION' }}
          </span>
        </div>

      <div class="detail-list">
  <p v-if="booking.showtime?.studio?.name">
    <strong>Studio:</strong> {{ booking.showtime.studio.name }}
  </p>
  <p>
    <strong>Kursi:</strong>
    {{ seatCodesText }} ({{ booking.total_seats ?? booking.seats?.length ?? 0 }} kursi)
  </p>
 <div
  v-if="booking.customer_name || booking.customer_email || booking.customer_phone"
  class="customer-info"
>
  <strong>Pemesan :</strong>
  <p v-if="booking.customer_name">Nama : {{ booking.customer_name }}</p>
  <p v-if="booking.customer_email">Gmail : {{ booking.customer_email }}</p>
  <p v-if="booking.customer_phone">No Telpon : {{ booking.customer_phone }}</p>
</div>
  <p v-if="booking.expires_at && !isPaid">
    <strong>Batas Waktu Pembayaran:</strong>
    {{ formatDateTime(booking.expires_at) }}
  </p>
</div>

        <hr class="divider" />

        <div class="price-summary">
          <p>
            <span>Subtotal</span>
            <strong>
              {{ formatRupiah(booking.subtotal_amount ?? booking.total_amount) }}
            </strong>
          </p>
          <p>
            <span>Biaya Admin</span>
            <strong>{{ formatRupiah(booking.admin_fee ?? 0) }}</strong>
          </p>
          <p class="total-row">
            <span>Total Pembayaran</span>
            <strong>{{ formatRupiah(booking.total_amount) }}</strong>
          </p>
        </div>
      </div>

      <form class="card" @submit.prevent="confirmPayment">
        <h3>{{ isPaid ? 'Rincian Pembayaran' : 'Metode Pembayaran' }}</h3>

        <div v-if="!isPaid" class="method-list">
          <label class="method-option">
            <input v-model="paymentMethod" type="radio" value="QRIS" />
            <span>QRIS</span>
          </label>
          <label class="method-option">
            <input v-model="paymentMethod" type="radio" value="E_WALLET" />
            <span>E WALLET</span>
          </label>
           <label class="method-option">
            <input v-model="paymentMethod" type="radio" value="DEBIT_CARD" />
            <span>DEBIT_CARD</span>
          </label>
          <label class="method-option">
            <input v-model="paymentMethod" type="radio" value="VIRTUAL_ACCOUNT" />
            <span>VIRTUAL ACCOUNT</span>
          </label>
        </div>

        <p v-if="errorMessage" class="error">{{ errorMessage }}</p>

        <div v-if="successMessage || isPaid" class="receipt-box">
          <p class="success">
            {{ successMessage || 'Tiket sudah terbayar dan terkonfirmasi.' }}
          </p>
          <p class="receipt-meta">
            <strong>Kode Booking:</strong>
            {{ booking.booking_code || `#${booking.id}` }} 
            <p> <strong>Metode:</strong>
            {{ paidMethod || paymentMethod }}</p>
            <p> <strong>Total:</strong>
            {{ formatRupiah(booking.total_amount) }}</p>
           
          </p>
        </div>

        <div class="actions">
          <button
            v-if="!isPaid"
            type="submit"
            class="primary-btn"
            :disabled="paying"
          >
            {{ paying ? 'Memproses Pembayaran...' : 'Bayar Sekarang' }}
          </button>
          <button
            v-else
            type="button"
            class="primary-btn"
            @click="router.push('/')"
          >
            Selesai &amp; Ke Beranda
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

.card {
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  padding: 1rem;
  margin-bottom: 1rem;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.75rem;
}

.code {
  margin: 0 0 0.25rem;
  font-size: 0.9rem;
  color: #4b5563;
}

.card h2,
.card h3 {
  margin: 0 0 0.5rem;
}

.status-badge {
  background: #fef3c7;
  color: #92400e;
  font-size: 0.78rem;
  font-weight: 600;
  padding: 0.25rem 0.6rem;
  border-radius: 999px;
  white-space: nowrap;
}

.status-badge.paid {
  background: #dcfce7;
  color: #166534;
}

.detail-list p {
  margin: 0.35rem 0;
  font-size: 0.92rem;
  color: #374151;
}

.divider {
  border: none;
  border-top: 1px solid #e5e7eb;
  margin: 0.85rem 0;
}

.price-summary p {
  display: flex;
  justify-content: space-between;
  margin: 0.35rem 0;
  font-size: 0.92rem;
}

.total-row {
  font-size: 1rem !important;
  padding-top: 0.35rem;
}

.method-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-bottom: 1rem;
}

.method-option {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.6rem 0.75rem;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-size: 0.9rem;
  cursor: pointer;
}

.receipt-box {
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  border-radius: 6px;
  padding: 0.75rem;
  margin-bottom: 1rem;
}

.receipt-meta {
  margin: 0.35rem 0 0;
  font-size: 0.88rem;
  color: #1f2937;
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
  margin: 0;
  color: #15803d;
  font-size: 0.9rem;
  font-weight: 600;
}
</style>