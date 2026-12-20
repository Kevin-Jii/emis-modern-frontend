import assert from 'node:assert/strict';
import test from 'node:test';
import {useWorkstationPatientDetail} from '../src/modules/workstation-patient-directory/useWorkstationPatientDetail.ts';

test('workstation patient detail opens existing drawer state from directory rows', () => {
  const detail = useWorkstationPatientDetail();
  detail.openPatientDetail({cstNam: '张三', version: 3, grnChl: 1});
  assert.equal(detail.detailOpen.value, false);

  detail.openPatientDetail({emgSeq: 17, cstNam: '张三', version: 3, grnChl: 1});
  assert.equal(detail.detailOpen.value, true);
  assert.equal(detail.selectedEmgSeq.value, 17);
  assert.equal(detail.selectedPatientName.value, '张三');
  assert.equal(detail.selectedPatientVersion.value, 3);
  assert.equal(detail.selectedGreenChannel.value, '1');
});
