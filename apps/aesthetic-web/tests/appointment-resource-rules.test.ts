import assert from 'node:assert/strict';
import test from 'node:test';
import {requiredResourceTypes, resourceBelongsToStore} from '../src/appointment-resource-rules';

test('预约类型决定必需资源组合', () => {
  assert.deepEqual(requiredResourceTypes('CONSULTATION'), ['STAFF', 'ROOM']);
  assert.deepEqual(requiredResourceTypes('REVIEW'), ['STAFF', 'ROOM']);
  assert.deepEqual(requiredResourceTypes('TREATMENT'), ['STAFF', 'ROOM', 'EQUIPMENT']);
  assert.deepEqual(requiredResourceTypes('UNKNOWN'), []);
});

test('预约资源只能来自本次服务门店', () => {
  assert.equal(resourceBelongsToStore({aestheticStoreId: 7}, 7), true);
  assert.equal(resourceBelongsToStore({aestheticStoreId: 8}, 7), false);
  assert.equal(resourceBelongsToStore({}, 7), false);
  assert.equal(resourceBelongsToStore({aestheticStoreId: 7}), false);
});
