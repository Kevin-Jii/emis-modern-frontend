import assert from 'node:assert/strict';
import test from 'node:test';
import {patientNursingSheetItems, patientNursingSheetQuery} from '../src/modules/patient-detail/patient-nursing-links.ts';

test('patient nursing links keep emgSeq and existing sheet paths', () => {
  assert.deepEqual(patientNursingSheetQuery(17, ' 张三 '), {emgSeq: '17', patientName: '张三'});
  assert.deepEqual(patientNursingSheetQuery('18'), {emgSeq: '18'});
  assert.throws(() => patientNursingSheetQuery('0'), /emgSeq/);
  const paths = patientNursingSheetItems().map(item => item.path);
  assert.equal(paths.includes('/menu_manage_nursing_nursing_sheet_condition_condition_record_sheet'), true);
  assert.equal(paths.includes('/menu_manage_nursing_nursing_sheet_assessment'), true);
});
