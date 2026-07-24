import {
  EMIS_PLUGIN_CONTRACT_VERSION,
  type EmisPluginDefinition,
  type EmisPluginManifest
} from '@emis/plugin-contract';

export const GRADEFORMS_PLUGIN_ID = 'gradeforms' as const;

export const gradeformsManifest = {
  id: GRADEFORMS_PLUGIN_ID,
  version: '0.1.0',
  contractVersion: EMIS_PLUGIN_CONTRACT_VERSION,
  name: '评分评估',
  description: '项目级分级评估、Braden 评分和系统评估能力。',
  components: [
    {key: 'gradeforms-rating', label: '分级评估', permissionModule: 'GRADEFORMS'},
    {key: 'gradeforms-braden', label: 'Braden 评分', permissionModule: 'GRADEFORMS'},
    {key: 'gradeforms-sys-assess', label: '系统评估', permissionModule: 'GRADEFORMS'}
  ],
  routes: [
    {
      key: 'gradeforms-rating', path: '/gradeforms/rating-list', title: '分级评估',
      componentKey: 'gradeforms-rating', iconKey: 'data-analysis', order: 10,
      permissionModule: 'GRADEFORMS', patientContextRequired: true
    },
    {
      key: 'gradeforms-braden', path: '/gradeforms/braden-list', title: 'Braden 评分',
      componentKey: 'gradeforms-braden', iconKey: 'memo', order: 20,
      permissionModule: 'GRADEFORMS', patientContextRequired: true
    },
    {
      key: 'gradeforms-sys-assess', path: '/gradeforms/sys-assess', title: '系统评估',
      componentKey: 'gradeforms-sys-assess', iconKey: 'operation', order: 30,
      permissionModule: 'GRADEFORMS', patientContextRequired: true
    }
  ],
  permissions: [{module: 'GRADEFORMS', actions: ['query', 'create', 'update', 'delete']}],
  capabilities: ['gradeforms.rest', 'gradeforms.assessment-schema', 'gradeforms.project-isolation']
} as const satisfies EmisPluginManifest;

export const gradeformsPlugin: EmisPluginDefinition = {manifest: gradeformsManifest};
