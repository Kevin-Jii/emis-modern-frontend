import {defineAsyncComponent} from 'vue';

export const DocumentPlatformPage = defineAsyncComponent(() => import('./DocumentPlatformPage.vue'));
export * from './document-center-api';
