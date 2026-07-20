<script setup lang="ts">
import type {AuthUser} from '@emis/shared-store';
import GradeformsPage from './GradeformsPage.vue';

defineProps<{
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
  user?: AuthUser | null;
}>();
</script>

<template>
  <GradeformsPage mode="sys-assess" v-bind="$props" />
</template>
