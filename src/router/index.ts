import { createRouter, createWebHistory } from 'vue-router';
import MoviesView from '../views/MoviesView.vue';
import BookingsView from '../views/BookingsView.vue';
import PaymentView from '../views/PaymentView.vue';


const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'movies',
      component: MoviesView,
    },
    {
      path: '/bookings/:showtimeId',
      name: 'bookings',
      component: BookingsView,
    },
    {
      path: '/bookings',
      name: 'bookings-list',
      component: BookingsView,
    },
    {
      path: '/bookings/:bookingId/payment',
      name: 'payment',
      component: PaymentView,
    },
  ],
});

export default router;