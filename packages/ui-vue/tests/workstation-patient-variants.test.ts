import assert from 'node:assert/strict';
import test from 'node:test';
import {resolveWorkstationPatientVariant} from '../src/components/workstation-patient-variants.ts';

test('hospital variants only override their declared workstation capabilities', () => {
  const variant = resolveWorkstationPatientVariant(12);

  assert.equal(variant.directory.preliminaryDiagnosisLabel, '主诉');
  assert.equal(variant.outcome.showRemark, true);
  assert.equal(variant.filters.showSignatureStatus, true);
  assert.equal(variant.outcome.showRosc, false);
});

test('unknown hospitals inherit the complete default workstation variant', () => {
  const variant = resolveWorkstationPatientVariant('new-hospital');

  assert.equal(variant.directory.patientIdentifier, 'visit-card');
  assert.equal(variant.filters.showSignatureStatus, true);
  assert.equal(variant.actions.primaryActionsLocation, 'direct');
  assert.equal(variant.outcome.transferredHospitalControl, 'text');
});

test('runtime project configuration takes precedence over the hospital variant', () => {
  const variant = resolveWorkstationPatientVariant(12, {
    directory: {preliminaryDiagnosisLabel: '院区初诊'},
    outcome: {showRemark: false, showRosc: true}
  });

  assert.equal(variant.directory.preliminaryDiagnosisLabel, '院区初诊');
  assert.equal(variant.outcome.showRemark, false);
  assert.equal(variant.outcome.showRosc, true);
  assert.equal(Object.isFrozen(variant), true);
  assert.equal(Object.isFrozen(variant.outcome), true);
});
