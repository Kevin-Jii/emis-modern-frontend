import type {Component} from 'vue';
import PersonnelMaintainUnavailablePage from './PersonnelMaintainUnavailablePage.vue';
import {personnelMaintainPageContracts} from './personnel-maintain-contract';

/**
 * Maps both the reviewed navigation paths and the legacy dynamic-menu keys.
 * The shared route whitelist imports this map from the main session so this
 * module can remain isolated from shared router ownership.
 */
export const personnelMaintainRouteEntries: Record<string, Component> = Object.fromEntries(
  personnelMaintainPageContracts.flatMap((page) => [
    [page.routePath, PersonnelMaintainUnavailablePage],
    [`/${page.legacyRouteName}`, PersonnelMaintainUnavailablePage],
    [`/${page.componentPath}`, PersonnelMaintainUnavailablePage],
    [`/src/${page.componentPath}`, PersonnelMaintainUnavailablePage]
  ])
);
