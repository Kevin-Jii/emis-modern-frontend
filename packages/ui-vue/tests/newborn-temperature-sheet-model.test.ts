import assert from 'node:assert/strict';
import test from 'node:test';
import {buildNewbornTemperatureSheetModel} from '../src/components/newborn-temperature-sheet-model.ts';

test('newborn temperature sheet restores screenshot header fields and birth days', () => {
  const model = buildNewbornTemperatureSheetModel(
    {
      motherName: '吴晓莉',
      birthDate: '2023-08-01',
      emgFkCodName: '妇产科',
      lgBedNam: '801',
      binganhao: '202300991'
    },
    [],
    '2023-08-01',
    '2023-08-07'
  );

  assert.equal(model.days.length, 7);
  assert.equal(model.slots.length, 42);
  assert.deepEqual(model.days.map(day => day.birthDay), ['1', '2', '3', '4', '5', '6', '7']);
  assert.equal(model.meta.motherName, '吴晓莉');
  assert.equal(model.meta.birthDate, '2023-08-01');
  assert.equal(model.meta.department, '妇产科');
  assert.equal(model.meta.bedNumber, '801');
  assert.equal(model.meta.medicalRecordNumber, '202300991');
});

test('newborn temperature sheet normalizes gram and kilogram weight aliases', () => {
  const model = buildNewbornTemperatureSheetModel(
    {birthDate: '2026-07-21'},
    [
      {recordedAt: '2026-07-21 02:00:00', birthWeight: '3180g'},
      {recordedAt: '2026-07-22 06:00:00', fields: {newbornWeight: '3.24kg'}},
      {recordedAt: '2026-07-23 10:00:00', weight: 3.3}
    ],
    '2026-07-21',
    '2026-07-27'
  );

  assert.equal(model.days[0]?.slots[0]?.weightGrams, 3180);
  assert.equal(model.days[1]?.slots[1]?.weightGrams, 3240);
  assert.equal(model.days[2]?.slots[2]?.weightGrams, 3300);
});

test('newborn temperature sheet leaves unavailable business fields blank', () => {
  const model = buildNewbornTemperatureSheetModel(undefined, [], '2026-07-21', '2026-07-27');

  assert.deepEqual(model.meta, {
    motherName: '',
    birthDate: '',
    department: '',
    bedNumber: '',
    medicalRecordNumber: ''
  });
  assert.equal(model.days[0]?.birthDay, '');
  assert.equal(model.slots.every(slot => slot.weightGrams === undefined), true);
});
