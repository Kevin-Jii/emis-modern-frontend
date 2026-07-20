<script setup lang="ts">
import EmergencyHomepagePage from './EmergencyHomepagePage.vue';

defineProps<{
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
  user?: import('@emis/shared-store').AuthUser | null;
}>();
</script>

<template>
  <EmergencyHomepagePage
    display-mode="screen"
    :project-id="projectId"
    :api-base-url="apiBaseUrl"
    :access-token="accessToken"
    :user="user"
  />
</template>
