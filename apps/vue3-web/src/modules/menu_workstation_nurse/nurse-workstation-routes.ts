import type {Component} from 'vue';
import InfusionLabelsPage from './InfusionLabelsPage.vue';
import NurseWorkstationPage from './NurseWorkstationPage.vue';
import {nurseWorkstationPageContracts, nurseWorkstationStaticRoutePaths} from './nurse-workstation-contract';

export const nurseWorkstationRouteEntries: Record<string, Component> = Object.fromEntries([
  ...nurseWorkstationPageContracts.flatMap((page) => [
    [page.routePath, page.key === 'infusion-labels' ? InfusionLabelsPage : NurseWorkstationPage],
    [`/${page.legacyRouteName}`, page.key === 'infusion-labels' ? InfusionLabelsPage : NurseWorkstationPage],
    [`/${page.componentPath}`, page.key === 'infusion-labels' ? InfusionLabelsPage : NurseWorkstationPage],
    [`/src/${page.componentPath}`, page.key === 'infusion-labels' ? InfusionLabelsPage : NurseWorkstationPage],
    [`/${page.componentPath.replace(/^views\//, '')}`, page.key === 'infusion-labels' ? InfusionLabelsPage : NurseWorkstationPage]
  ]),
  ...nurseWorkstationStaticRoutePaths.map((path) => [path, NurseWorkstationPage])
]);
