import type {EmisPluginComponentAdapter} from '@emis/plugin-contract';
import {GRADEFORMS_PLUGIN_ID, gradeformsManifest} from './manifest.js';

export type GradeformsComponentKey = typeof gradeformsManifest.components[number]['key'];

export type GradeformsComponents<TComponent> = Record<GradeformsComponentKey, TComponent>;

export function createGradeformsComponentAdapter<TComponent>(
  framework: string,
  components: GradeformsComponents<TComponent>
): EmisPluginComponentAdapter<TComponent> {
  return {
    pluginId: GRADEFORMS_PLUGIN_ID,
    framework,
    components
  };
}
