import type {Component} from 'vue';
import DoctorWorkstationPage from './DoctorWorkstationPage.vue';
import {
  doctorWorkstationPageContracts,
  doctorWorkstationStaticRoutePaths
} from './doctor-workstation-contract';

/**
 * Shared route-whitelist.ts imports this map from the main session. Keeping the
 * entries here leaves shared router ownership with the host application.
 */
export const doctorWorkstationRouteEntries: Record<string, Component> = Object.fromEntries([
  ...doctorWorkstationPageContracts.flatMap((page) => [
    [page.routePath, DoctorWorkstationPage],
    [`/${page.legacyRouteName}`, DoctorWorkstationPage],
    [`/${page.componentPath}`, DoctorWorkstationPage],
    [`/src/${page.componentPath}`, DoctorWorkstationPage]
  ]),
  ...doctorWorkstationStaticRoutePaths.map((path) => [path, DoctorWorkstationPage])
]);
