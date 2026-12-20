import type {Component} from 'vue';
import NurseSchedulingPage from './NurseSchedulingPage.vue';
import OrganizationConfigPage from './OrganizationConfigPage.vue';
import PersonnelShiftMaintenancePage from './PersonnelShiftMaintenancePage.vue';
import PersonnelMaintainBlockedPage from './PersonnelMaintainBlockedPage.vue';
import PersonnelMaintainUnavailablePage from './PersonnelMaintainUnavailablePage.vue';
import {personnelMaintainBlockedPage, personnelMaintainPageContracts} from './personnel-maintain-contract';

/**
 * Maps both the reviewed navigation paths and the legacy dynamic-menu keys.
 * The shared route whitelist imports this map from the main session so this
 * module can remain isolated from shared router ownership.
 */
export const personnelMaintainRouteEntries: Record<string, Component> = Object.fromEntries(
  personnelMaintainPageContracts.flatMap((page) => {
    const component = page.key === 'maintain-basic-info'
      ? OrganizationConfigPage
      : page.key === 'maintain-scheduling'
        ? NurseSchedulingPage
        : page.key === 'maintain-shift-maintenance'
          ? PersonnelShiftMaintenancePage
          : personnelMaintainBlockedPage(page.key)
            ? PersonnelMaintainBlockedPage
            : PersonnelMaintainUnavailablePage;
    return [
      [page.routePath, component],
      [`/${page.legacyRouteName}`, component],
      [`/${page.componentPath}`, component],
      [`/src/${page.componentPath}`, component]
    ];
  })
);
