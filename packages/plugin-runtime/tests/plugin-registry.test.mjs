import assert from 'node:assert/strict';
import test from 'node:test';
import {EMIS_PLUGIN_CONTRACT_VERSION, EmisPluginRegistry} from '../dist/index.js';

const manifest = {
  id: 'sample-plugin',
  version: '1.0.0',
  contractVersion: EMIS_PLUGIN_CONTRACT_VERSION,
  name: '示例插件',
  components: [{key: 'sample-page', label: '示例页面'}],
  routes: [{key: 'sample', path: '/sample', title: '示例', componentKey: 'sample-page'}]
};

test('registers a plugin and resolves its framework adapter', () => {
  const registry = new EmisPluginRegistry();
  registry.register({manifest});
  registry.registerAdapter({pluginId: manifest.id, framework: 'vue', components: {'sample-page': 'component'}});
  assert.equal(registry.resolveComponentByKey('vue', 'sample-page'), 'component');
  assert.equal(registry.snapshots()[0].state, 'registered');
});

test('rejects undeclared and incomplete component adapters', () => {
  const registry = new EmisPluginRegistry();
  registry.register({manifest});
  assert.throws(
    () => registry.registerAdapter({pluginId: manifest.id, framework: 'vue', components: {other: 'component'}}),
    /未声明组件/
  );
});

test('runs setup and teardown lifecycle', async () => {
  const events = [];
  const registry = new EmisPluginRegistry();
  registry.register({
    manifest,
    setup: context => events.push(`setup:${context.projectId}`),
    teardown: () => events.push('teardown')
  });
  await registry.activate(manifest.id, {projectId: '9', apiBaseUrl: '/api'});
  await registry.deactivate(manifest.id);
  assert.deepEqual(events, ['setup:9', 'teardown']);
  assert.equal(registry.snapshot(manifest.id).state, 'registered');
});
