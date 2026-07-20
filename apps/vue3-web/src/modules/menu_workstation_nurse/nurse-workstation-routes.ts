import type {Component} from 'vue';
import NurseWorkstationPage from './NurseWorkstationPage.vue';
import {nurseWorkstationPageContracts, nurseWorkstationStaticRoutePaths} from './nurse-workstation-contract';

export const nurseWorkstationRouteEntries: Record<string, Component> = Object.fromEntries([
  ...nurseWorkstationPageContracts.flatMap((page) => [
    [page.routePath, NurseWorkstationPage],
    [`/${page.legacyRouteName}`, NurseWorkstationPage],
    [`/${page.componentPath}`, NurseWorkstationPage],
    [`/src/${page.componentPath}`, NurseWorkstationPage],
    [`/${page.componentPath.replace(/^views\//, '')}`, NurseWorkstationPage]
  ]),
  ...nurseWorkstationStaticRoutePaths.map((path) => [path, NurseWorkstationPage])
]);
