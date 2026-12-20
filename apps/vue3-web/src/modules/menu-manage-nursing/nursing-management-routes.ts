import {defineAsyncComponent, type Component} from 'vue';
import {
  nursingAliasesForComponentPath,
  nursingLegacyComponentPaths,
  nursingSheetDispositionForComponentPath,
  nursingSheetDispositionForPath,
  type NursingSheetPageKey
} from './nursing-sheet-contract';

const pageComponents: Record<NursingSheetPageKey, Component> = {
  management: defineAsyncComponent(() => import('./NursingManagementPage.vue')),
  assessment: defineAsyncComponent(() => import('./NursingAssessmentPage.vue')),
  records: defineAsyncComponent(() => import('./NursingRecordsPage.vue')),
  'third-link': defineAsyncComponent(() => import('./NursingThirdLinkPage.vue')),
  unavailable: defineAsyncComponent(() => import('./NursingUnavailablePage.vue'))
};

function componentForPageKey(pageKey: NursingSheetPageKey): Component {
  return pageComponents[pageKey];
}

const routeEntries: Record<string, Component> = {};

for (const componentPath of nursingLegacyComponentPaths) {
  const component = componentForPageKey(nursingSheetDispositionForComponentPath(componentPath).pageKey);
  for (const alias of nursingAliasesForComponentPath(componentPath)) routeEntries[alias] = component;
}

for (const path of [
  '/nursingManage',
  '/nursing-manage',
  '/menu-manage-nursing',
  '/menu_manage_nursing',
  '/menu_manage_nursing_nursing_drug_registration',
  '/menu_manage_nursing_nursing_sheet_assessment',
  '/menu_manage_nursing_nursing_sheet_condition_condition_record_sheet',
  '/menu_manage_nursing_nursing_sheet_handover',
  '/menu_manage_nursing_nursing_sys_assessment',
  '/menu_manage_nursing_nursing_third_link'
]) {
  const disposition = nursingSheetDispositionForPath(path);
  if (disposition) routeEntries[path] = componentForPageKey(disposition.pageKey);
}

export const nursingManagementRouteEntries = routeEntries;

export function nursingManagementComponentForPath(path: string): Component | undefined {
  return nursingManagementRouteEntries[path] || nursingManagementRouteEntries[path.replace(/\/+$/, '')];
}
