import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatTemplateMaintenanceDate,
  isTemplateMaintenanceRowEnabled,
  templateMaintenanceKey,
  withAllTemplateMaintenanceFilter
} from '../src/modules/document-center/document-template-maintenance';

test('template maintenance status supports explicit and backend status values', () => {
  assert.equal(isTemplateMaintenanceRowEnabled({id: 1, code: 'a', name: 'A', status: 'DRAFT', enabled: true}), true);
  assert.equal(isTemplateMaintenanceRowEnabled({id: 2, code: 'b', name: 'B', status: 'PUBLISHED'}), true);
  assert.equal(isTemplateMaintenanceRowEnabled({id: 3, code: 'c', name: 'C', status: 'ARCHIVED'}), false);
});

test('template maintenance filters contain one stable all item', () => {
  assert.deepEqual(withAllTemplateMaintenanceFilter([
    {key: 'all', label: '所有模板'},
    {key: 'admission', label: '入院记录', count: 3}
  ], 8), [
    {key: 'all', label: '所有模板', count: 8, disabled: undefined},
    {key: 'admission', label: '入院记录', count: 3}
  ]);
});

test('template maintenance helpers retain key types and normalize ISO dates', () => {
  assert.notEqual(templateMaintenanceKey(1), templateMaintenanceKey('1'));
  assert.equal(formatTemplateMaintenanceDate('2026-07-27T12:34:56Z'), '2026-07-27 12:34');
  assert.equal(formatTemplateMaintenanceDate(), '--');
});
