<template>
  <div class="bg-base-300 shadow-lg rounded-lg px-4 py-1 blog relative">
    <div v-if="title" class="text-2xl md:text-4xl font-bold text-info mt-3">
      {{ title }}
    </div>
    <p v-for="(line, index) in lines" :key="index">{{ line }}</p>
    <slot />
  </div>
</template>

<script setup lang="ts">
defineProps<{ title?: string; lines: string[] }>();
</script>
