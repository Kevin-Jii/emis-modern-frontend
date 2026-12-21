import assert from 'node:assert/strict';
import test from 'node:test';
import {isFullscreenMenuLayout, normalizeMenuLayout} from '../src/menu-layout.ts';

test('menu layout defaults to standard when backend omits or sends invalid value', () => {
  assert.equal(normalizeMenuLayout(undefined), 'standard');
  assert.equal(normalizeMenuLayout(null), 'standard');
  assert.equal(normalizeMenuLayout('wide'), 'standard');
  assert.equal(normalizeMenuLayout(undefined, 'doctor-workstation'), 'standard');
});

test('emergency homepage and pre-triage fall back to fullscreen layouts without backend layout', () => {
  assert.equal(normalizeMenuLayout(undefined, 'emergency-homepage'), 'bigscreen');
  assert.equal(normalizeMenuLayout(undefined, 'pre-triage-registration'), 'fullscreen');
});

test('explicit backend layout wins over component fallback', () => {
  assert.equal(normalizeMenuLayout('standard', 'emergency-homepage'), 'standard');
  assert.equal(normalizeMenuLayout('fullscreen', 'doctor-workstation'), 'fullscreen');
  assert.equal(normalizeMenuLayout('bigscreen'), 'bigscreen');
});

test('only fullscreen and bigscreen render without sidebar', () => {
  assert.equal(isFullscreenMenuLayout('standard'), false);
  assert.equal(isFullscreenMenuLayout(undefined), false);
  assert.equal(isFullscreenMenuLayout('fullscreen'), true);
  assert.equal(isFullscreenMenuLayout('bigscreen'), true);
});
