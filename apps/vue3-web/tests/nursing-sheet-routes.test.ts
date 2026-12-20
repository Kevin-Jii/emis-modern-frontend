import assert from 'node:assert/strict';
import test from 'node:test';
import {
  nursingAliasesForComponentPath,
  nursingLegacyComponentPaths,
  nursingLegacyRouteKey,
  nursingSheetDispositionForComponentPath,
  nursingSheetDispositionForPath
} from '../src/modules/menu-manage-nursing/nursing-sheet-contract.ts';

test('hospital variants of migrated nursing sheets reuse the migrated pages', () => {
  assert.equal(
    nursingSheetDispositionForComponentPath('src/views/menu-manage-nursing/nursing-sheet-condition/condition-record-sheet/index-YiWu.vue').pageKey,
    'records'
  );
  assert.equal(
    nursingSheetDispositionForPath('/menu_manage_nursing_nursing_sheet_condition_condition_record_sheet')?.pageKey,
    'records'
  );
  assert.equal(
    nursingSheetDispositionForComponentPath('src/views/menu-manage-nursing/nursing-sheet-assessment/index-In-Linan.vue').pageKey,
    'assessment'
  );
  assert.equal(
    nursingSheetDispositionForComponentPath('src/views/menu-manage-nursing/nursing-sys-assessment/index-ey.vue').pageKey,
    'assessment'
  );
  assert.equal(
    nursingSheetDispositionForPath('/menu_manage_nursing_nursing_sheet_handover')?.pageKey,
    'records'
  );
  assert.equal(
    nursingSheetDispositionForPath('/menu_manage_nursing_nursing_drug_registration')?.pageKey,
    'records'
  );
});

test('specialty nursing sheets without REST go to the migration status page', () => {
  const specialtyPaths = [
    'src/views/menu-manage-nursing/nursing-sheet-condition/condition-blood-sheet/index.vue',
    'src/views/menu-manage-nursing/nursing-sheet-condition/condition-critical-sheet/index-xh.vue',
    'src/views/menu-manage-nursing/nursing-sheet-condition/condition-sore-sheet/index-ey.vue',
    'src/views/menu-manage-nursing/nursing-sheet-condition/condition-treatment-TMC/index.vue',
    'src/views/menu-manage-nursing/nursing-sheet-condition/add-condition-treatment/index.vue',
    'src/views/menu-manage-nursing/nursing-sheet-handover/handover-CPR/index-yuhuan.vue',
    'src/views/menu-manage-nursing/nursing-sheet-handover/handover-hemodialysis-patients/index-yw.vue',
    'src/views/menu-manage-nursing/nursing-sheet-handover/notice-pressure-sore/index.vue'
  ];

  for (const componentPath of specialtyPaths) {
    const disposition = nursingSheetDispositionForComponentPath(componentPath);
    assert.equal(disposition.pageKey, 'unavailable', componentPath);
    assert.match(disposition.blockerReason || '', /不会改去请求通用/);
  }

  assert.equal(
    nursingSheetDispositionForPath('/menu_manage_nursing_nursing_sheet_condition_condition_blood_sheet')?.title,
    '输血护理记录单'
  );
  assert.equal(
    nursingSheetDispositionForPath('/src/views/menu-manage-nursing/nursing-sheet-handover/handover-CPR/index.vue')?.pageKey,
    'unavailable'
  );
});

test('nursing third link stays on the external contract blocker page', () => {
  const disposition = nursingSheetDispositionForPath('/menu_manage_nursing_nursing_third_link');
  assert.equal(disposition?.pageKey, 'third-link');
  assert.match(disposition?.blockerReason || '', /不生成跳转/);
});

test('legacy nursing aliases include route names and historical component paths', () => {
  const aliases = nursingAliasesForComponentPath(
    'src/views/menu-manage-nursing/nursing-sheet-condition/condition-record-sheet/index-xinhua.vue'
  );
  assert.equal(aliases.includes('/menu_manage_nursing_nursing_sheet_condition_condition_record_sheet'), true);
  assert.equal(aliases.includes('/src/views/menu-manage-nursing/nursing-sheet-condition/condition-record-sheet/index-xinhua.vue'), true);
  assert.equal(
    nursingLegacyRouteKey('src/views/menu-manage-nursing/nursing-sheet-handover/handover-CPR/index.vue'),
    'menu_manage_nursing_nursing_sheet_handover_handover_cpr'
  );
  assert.equal(nursingLegacyComponentPaths.length, 87);
});
