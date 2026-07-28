import {defineAsyncComponent} from 'vue';
import {defineDocumentAsyncComponent} from './document-async-component';

export const DocumentPlatformPage = defineDocumentAsyncComponent(() => import('./DocumentPlatformPage.vue'));
export const DocumentTemplateDesignerPage = defineDocumentAsyncComponent(() => import('./DocumentTemplateDesignerPage.vue'));
export const DocumentReadonlyView = defineAsyncComponent(() => import('./DocumentReadonlyView.vue'));
export const DocumentTemplateMaintenanceLayout = defineAsyncComponent(() => import('./DocumentTemplateMaintenanceLayout.vue'));
export * from './document-center-api';
export * from './document-rendering';
export * from './document-template-maintenance';
