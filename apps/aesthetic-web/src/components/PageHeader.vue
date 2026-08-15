<script setup lang="ts">
defineProps<{title: string; description: string; meta?: string}>();
</script>

<template>
  <header class="page-heading">
    <div class="page-heading__copy">
      <div class="page-heading__line"><h1>{{ title }}</h1><span v-if="meta">{{ meta }}</span></div>
      <p>{{ description }}</p>
    </div>
    <div v-if="$slots.actions" class="page-heading__actions"><slot name="actions" /></div>
  </header>
</template>
