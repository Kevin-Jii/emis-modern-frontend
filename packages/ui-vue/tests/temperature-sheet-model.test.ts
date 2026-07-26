import assert from 'node:assert/strict';
import test from 'node:test';
import {buildTemperatureSheetModel} from '../src/components/temperature-sheet-model.ts';

test('temperature sheet restores seven days and calculates hospitalization days', () => {
  const model = buildTemperatureSheetModel(
    {
      cstNam: '测试患者',
      rgDate: '2023-08-01',
      emgFkCodName: '呼吸内科',
      hisYsZd: '肺炎',
      lgBedNam: '801',
      binganhao: '202300991'
    },
    [],
    '2023-09-01',
    '2023-09-07'
  );

  assert.equal(model.days.length, 7);
  assert.equal(model.slots.length, 42);
  assert.deepEqual(model.days.map(day => day.dateLabel), ['9-1', '2', '3', '4', '5', '6', '7']);
  assert.equal(model.days[0]?.hospitalDay, '32');
  assert.equal(model.days[6]?.hospitalDay, '38');
  assert.equal(model.meta.department, '呼吸内科');
});

test('temperature sheet maps record aliases to the nearest standard time slot', () => {
  const record = {
    occurredAt: '2026-07-27 04:59:58',
    fields: {
      tmpNbr: '36.8',
      hrtRte: '82',
      breNbr: '18',
      sbpupNbr: '126',
      sbpdownNbr: '78',
      nrsSco: '5',
      cstTempType: '腋温',
      allergyDrug: '青霉素'
    }
  };
  const model = buildTemperatureSheetModel(undefined, [record], '2026-07-21', '2026-07-27');
  const slot = model.days[6]?.slots[1];

  assert.equal(slot?.hour, 6);
  assert.equal(slot?.temperature, 36.8);
  assert.equal(slot?.temperatureKind, 'axillary');
  assert.equal(slot?.heartRate, 82);
  assert.equal(slot?.painScore, 5);
  assert.equal(slot?.details.respiratory, '18');
  assert.equal(slot?.details.bloodPressure, '126/78');
  assert.equal(slot?.details.allergy, '青霉素');
});

test('temperature sheet preserves screenshot-only fields when supplied by the backend', () => {
  const model = buildTemperatureSheetModel(
    {admissionDate: '2026-07-21', surgeryDate: '2026-07-24'},
    [{
      recordedAt: '2026-07-25 10:00:00',
      intake: '500ml',
      output: '67ml',
      stoolCount: 2,
      urineCount: 3,
      heightCm: 167,
      weightKg: 90,
      eventText: '不升'
    }],
    '2026-07-21',
    '2026-07-27'
  );
  const slot = model.days[4]?.slots[2];

  assert.equal(model.days[3]?.postoperativeDay, '手术日');
  assert.equal(model.days[4]?.postoperativeDay, '1');
  assert.equal(slot?.details.intake, '500ml');
  assert.equal(slot?.details.output, '67ml');
  assert.equal(slot?.details.stool, '2');
  assert.equal(slot?.details.urine, '3');
  assert.equal(slot?.details.height, '167');
  assert.equal(slot?.details.weight, '90');
  assert.equal(slot?.eventText, '不升');
});
