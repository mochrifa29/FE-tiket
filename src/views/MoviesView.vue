<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  getMovieShowtimes,
  getMovies,
  getShowtimes,
  type MovieItem,
  type ShowtimeItem,
} from '../services/api';

const router = useRouter();

const movies = ref<MovieItem[]>([]);
const loading = ref(true);
const errorMessage = ref('');

function toList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object') {
    const obj = data as { showtimes?: unknown; data?: unknown };
    if (Array.isArray(obj.showtimes)) return obj.showtimes as T[];
    if (Array.isArray(obj.data)) return obj.data as T[];
  }
  return [];
}

function formatDate(value?: string) {
  if (!value) return '';
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  const d = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(value);

  if (Number.isNaN(d.getTime())) return value;

  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatTime(value?: string) {
  if (!value) return '-';
  const timeMatch = /^(\d{2}:\d{2})(?::\d{2})?/.exec(value.trim());
  if (timeMatch) return timeMatch[1];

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

async function loadMovies() {
  loading.value = true;
  errorMessage.value = '';

  try {
    const res = await getMovies();
    const list = toList<MovieItem>(res.data);
    let allShowtimes: ShowtimeItem[] | null = null;

    movies.value = await Promise.all(
      list.map(async (movie) => {
        if (Array.isArray(movie.showtimes) && movie.showtimes.length > 0) {
          return movie;
        }

        try {
          const stRes = await getMovieShowtimes(movie.id);
          const byMovie = toList<ShowtimeItem>(stRes.data);
          if (byMovie.length > 0) {
            return { ...movie, showtimes: byMovie };
          }
        } catch {
          // Lanjut ke fallback /showtimes
        }

        if (allShowtimes === null) {
          try {
            const allRes = await getShowtimes();
            allShowtimes = toList<ShowtimeItem>(allRes.data);
          } catch {
            allShowtimes = [];
          }
        }

        return {
          ...movie,
          showtimes: allShowtimes.filter((st) => {
            const stMovieId = st.movie_id ?? st.movieId ?? st.movie?.id;
            return String(stMovieId) === String(movie.id);
          }),
        };
      }),
    );
  } catch {
    errorMessage.value = 'Gagal memuat daftar film.';
  } finally {
    loading.value = false;
  }
}

function goToBooking(showtimeId: string | number) {
  router.push({
    name: 'bookings',
    params: { showtimeId: String(showtimeId) },
  });
}

onMounted(loadMovies);
</script>

<template>
  <section class="page">
    <h1>Sedang Tayang</h1>

    <p v-if="loading">Memuat film...</p>
    <p v-else-if="errorMessage" class="error">{{ errorMessage }}</p>

    <div v-else class="list">
  <div v-for="movie in movies" :key="movie.id" class="card">
    <div class="card-body">
      <img
        v-if="movie.poster_url || movie.posterUrl"
        :src="movie.poster_url || movie.posterUrl"
        :alt="movie.title || movie.name || 'Poster film'"
        class="poster"
        loading="lazy"
      />
      <div v-else class="poster poster-placeholder">
        Tidak ada gambar
      </div>

      <div class="content">
        <h2>{{ movie.title || movie.name }}</h2>
        <p class="desc">{{ movie.synopsis || movie.description }}</p>

        <div class="showtimes">
          <strong>Jadwal:</strong>
          <span v-if="!movie.showtimes?.length" class="muted">
            Belum ada jadwal
          </span>
          <button
            v-for="st in movie.showtimes || []"
            :key="st.id"
            type="button"
            class="slot-btn"
            @click="goToBooking(st.id)"
          >
            <span v-if="formatDate(st.showDate || st.show_date)">
              {{ formatDate(st.showDate || st.show_date) }} -
            </span>
            {{ formatTime(st.startTime || st.start_time) }} -
            <span v-if="getStudioLabel(st)">
              {{ getStudioLabel(st) }} -
            </span>
            {{
              formatRupiah(
                st.basePrice ??
                  st.base_price ??
                  (st as { basePrice?: number | string }).basePrice ??
                  st.price,
              )
            }}
          </button>
        </div>
      </div>
    </div>
  </div>
</div>
  </section>
</template>

<style scoped>
.page {
  padding: 0.5rem 0;
}
.list {
  display: grid;
  gap: 1rem;
  margin-top: 1rem;
}
.card {
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  padding: 1rem;
}
.card h2 {
  margin: 0 0 0.4rem;
  font-size: 1.15rem;
}
.desc {
  margin: 0 0 0.75rem;
  color: #4b5563;
  font-size: 0.92rem;
}
.showtimes {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}
.slot-btn {
  padding: 0.4rem 0.75rem;
  border: 1px solid #111827;
  border-radius: 6px;
  background: #ffffff;
  cursor: pointer;
  font-size: 0.85rem;
}
.slot-btn:hover {
  background: #111827;
  color: #ffffff;
}
.muted {
  color: #9ca3af;
  font-size: 0.88rem;
}
.error {
  color: #b91c1c;
}

.card-body {
  display: flex;
  gap: 1rem;
  align-items: flex-start;
}

.poster {
  width: 96px;
  height: 140px;
  object-fit: cover;
  border-radius: 6px;
  flex-shrink: 0;
  background: #f3f4f6;
}

.poster-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.75rem;
  color: #6b7280;
  border: 1px dashed #d1d5db;
  text-align: center;
  padding: 0.25rem;
}

.content {
  flex: 1;
  min-width: 0;
}
</style>