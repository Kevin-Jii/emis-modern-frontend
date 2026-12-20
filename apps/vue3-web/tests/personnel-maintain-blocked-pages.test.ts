import assert from 'node:assert/strict';
import test from 'node:test';
import {
  personnelMaintainApiContracts,
  personnelMaintainBlockedPages,
  personnelMaintainPageContracts
} from '../src/modules/menu-personnel-maintain/personnel-maintain-contract.ts';

test('incident and standards pages stay blocked without inferred REST modules', () => {
  const incident = personnelMaintainPageContracts.find((page) => page.key === 'maintain-incident');
  const standards = personnelMaintainPageContracts.find((page) => page.key === 'maintain-standards');
  assert.ok(incident);
  assert.ok(standards);
  assert.deepEqual(incident.apiModules, []);
  assert.deepEqual(standards.apiModules, []);
  assert.equal(personnelMaintainApiContracts.some((api) => /incident|standard/i.test(api.inferredRestPath)), false);
  assert.equal(personnelMaintainBlockedPages.length, 2);
  for (const page of personnelMaintainBlockedPages) {
    assert.equal(page.status, 'BLOCKED_NO_LOCAL_CONTRACT');
    assert.ok(page.missingArtifacts.length >= 4);
    assert.ok(page.rejectedReuse.length >= 3);
  }
});
