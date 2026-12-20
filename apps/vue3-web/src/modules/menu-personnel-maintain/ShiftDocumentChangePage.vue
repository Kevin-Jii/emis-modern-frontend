<script setup lang="ts">
import PersonnelHandoverPage from './PersonnelHandoverPage.vue';

defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string}>();
</script>

<template>
  <PersonnelHandoverPage v-bind="$props" kind="document" />
</template>
