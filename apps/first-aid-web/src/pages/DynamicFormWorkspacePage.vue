<script setup lang="ts">
import {computed} from 'vue';
import type {AuthUser} from '@emis/shared-store';
import {
  DynamicFormDesignerPage,
  createRemoteDynamicFormRepository
} from '@emis/dynamic-form-vue';
import '@emis/dynamic-form-vue/dist/index.css';

const props = defineProps<{
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
  user?: AuthUser | null;
}>();

const repository = computed(() => createRemoteDynamicFormRepository({
  apiBaseUrl: props.apiBaseUrl,
  accessToken: props.accessToken
}));
</script>

<template>
  <DynamicFormDesignerPage
    :project-id="projectId"
    :api-base-url="apiBaseUrl"
    :access-token="accessToken"
    :user="user"
    :repository="repository"
  />
</template>
