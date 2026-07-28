<script setup lang="ts">
import type {AuthUser} from '@emis/shared-store';
import DocumentPlatformPage from './DocumentPlatformPage.vue';

const props = defineProps<{
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
  user?: AuthUser | null;
  embedded?: boolean;
}>();
</script>

<template>
  <DocumentPlatformPage
    :project-id="props.projectId"
    :api-base-url="props.apiBaseUrl"
    :access-token="props.accessToken"
    :user="props.user"
    :embedded="props.embedded"
    template-designer-only
  />
</template>
