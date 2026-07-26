import {defineAsyncComponent} from 'vue';

export const DocumentPlatformPage = defineAsyncComponent(() => import('./DocumentPlatformPage.vue'));
export const DocumentReadonlyView = defineAsyncComponent(() => import('./DocumentReadonlyView.vue'));
export * from './document-center-api';
export * from './document-rendering';
