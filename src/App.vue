<script setup lang="ts">
import { RouterView } from 'vue-router';
</script>

<template>
  <header class="navbar">
    Bioskop TIX
  </header>

  <main class="content">
    <RouterView />
  </main>
</template>

<style scoped>
.navbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.9rem 1.5rem;
  background: #111827;
  color: #ffffff;
}

.brand {
  color: #ffffff;
  text-decoration: none;
  font-weight: 700;
  font-size: 1.1rem;
}

.nav-links a {
  color: #d1d5db;
  text-decoration: none;
  font-size: 0.95rem;
}

.nav-links a.router-link-exact-active {
  color: #ffffff;
  font-weight: 600;
}

.content {
  max-width: 900px;
  margin: 0 auto;
  padding: 1.25rem;
}
</style>

<style>
body {
  margin: 0;
  background: #f3f4f6;
  color: #111827;
  font-family: system-ui, -apple-system, sans-serif;
}
</style>