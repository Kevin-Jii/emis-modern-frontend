<script setup lang="ts">
import KnowledgeDictionaryPage from './KnowledgeDictionaryPage.vue';

defineProps<{
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
}>();
</script>

<template>
  <KnowledgeDictionaryPage
    :project-id="projectId"
    :api-base-url="apiBaseUrl"
    :access-token="accessToken"
    kind="surgery"
    title="手术字典"
  />
</template>
