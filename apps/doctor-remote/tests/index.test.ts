import assert from 'node:assert/strict';
import test from 'node:test';
import {
  administrationsPerDay,
  calculateOrderQuantity,
  normalizeOrderItem,
  normalizeOrderOptions
} from '../src/doctor-order-entry';
import {resolveNextEnterTarget} from '../src/directives/enter-next';

test('normalizes legacy and REST order options without duplicate values', () => {
  assert.deepEqual(normalizeOrderOptions([
    {infocode: '2', info: '临时医嘱'},
    {value: '1', label: '长期医嘱'},
    {code: '2', name: '重复临时医嘱'}
  ]), [
    {infocode: '2', info: '临时医嘱', value: '2', label: '临时医嘱'},
    {value: '1', label: '长期医嘱'}
  ]);
});

test('normalizes legacy medication catalog fields', () => {
  const item = normalizeOrderItem({
    xh: 'Y001', mc: '注射用药', ypgg: '1g', smallDw: 'mg', bigDw: '支',
    smallSl: 500, ypbzl: 1000, gyfs: 'IV', gyfsmc: '静滴', frequCode: 'BID',
    frequName: '每日两次', lsj: 12.5, actualkc: 20, warnFlag: 1
  });
  assert.equal(item.itemCode, 'Y001');
  assert.equal(item.name, '注射用药');
  assert.equal(item.conversionRatio, 1000);
  assert.equal(item.warning, true);
});

test('calculates once-receive quantity from dose, frequency, days and conversion ratio', () => {
  assert.equal(administrationsPerDay({value: 'BID'}), 2);
  assert.equal(administrationsPerDay({value: 'Q6H'}), 4);
  assert.equal(calculateOrderQuantity(500, 3, {value: 'BID'}, 1000), 3);
});

test('resolves the next enter target and only loops when configured', () => {
  const fields = [{name: 'name'}, {name: 'dose'}, {name: 'frequency'}];
  assert.equal(resolveNextEnterTarget(fields[0], fields), fields[1]);
  assert.equal(resolveNextEnterTarget(fields[2], fields), undefined);
  assert.equal(resolveNextEnterTarget(fields[2], fields, true), fields[0]);
});
