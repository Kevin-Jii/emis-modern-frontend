import type {Component} from 'vue';
import DoctorHandoverPage from './DoctorHandoverPage.vue';
import NurseSchedulingPage from './NurseSchedulingPage.vue';
import NurseShiftChangePage from './NurseShiftChangePage.vue';
import OrganizationConfigPage from './OrganizationConfigPage.vue';
import PersonnelMeetingHandoverPage from './PersonnelMeetingHandoverPage.vue';
import PersonnelShiftMaintenancePage from './PersonnelShiftMaintenancePage.vue';
import PersonnelMaintainBlockedPage from './PersonnelMaintainBlockedPage.vue';
import PersonnelMaintainUnavailablePage from './PersonnelMaintainUnavailablePage.vue';
import ShiftDocumentChangePage from './ShiftDocumentChangePage.vue';
import {personnelMaintainBlockedPage, personnelMaintainPageContracts} from './personnel-maintain-contract';

const pageComponents: Record<string, Component> = {
  'maintain-basic-info': OrganizationConfigPage,
  'maintain-doctor-handover': DoctorHandoverPage,
  'maintain-meeting-handover': PersonnelMeetingHandoverPage,
  'maintain-scheduling': NurseSchedulingPage,
  'maintain-shift-change': NurseShiftChangePage,
  'maintain-shift-docchange': ShiftDocumentChangePage,
  'maintain-shift-maintenance': PersonnelShiftMaintenancePage
};

/**
 * Maps both the reviewed navigation paths and the legacy dynamic-menu keys.
 * The shared route whitelist imports this map from the main session so this
 * module can remain isolated from shared router ownership.
 */
export const personnelMaintainRouteEntries: Record<string, Component> = Object.fromEntries(
  personnelMaintainPageContracts.flatMap((page) => {
    const component = pageComponents[page.key]
      || (personnelMaintainBlockedPage(page.key) ? PersonnelMaintainBlockedPage : PersonnelMaintainUnavailablePage);
    return [
      [page.routePath, component],
      [`/${page.legacyRouteName}`, component],
      [`/${page.componentPath}`, component],
      [`/src/${page.componentPath}`, component]
    ];
  })
);
