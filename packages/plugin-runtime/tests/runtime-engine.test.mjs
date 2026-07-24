import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EMIS_PLUGIN_CONTRACT_VERSION,
  EMIS_RUNTIME_SCHEMA_VERSION,
  CooperativeRuntimeScheduler,
  RuntimeActionEngine,
  RuntimeExpressionEngine,
  RuntimeExtensionRegistry,
  RuntimePluginManager,
  RuntimeSchemaParser
} from '../dist/index.js';

function executionContext() {
  const values = new Map();
  return {
    applicationId: 'test-app',
    projectId: '9',
    environment: {},
    services: {},
    state: {
      get: path => values.get(path),
      set: (path, value) => values.set(path, value),
      patch: (path, value) => values.set(path, {...values.get(path), ...value}),
      snapshot: path => path ? values.get(path) : Object.fromEntries(values)
    }
  };
}

function schemaWithWidget(widget) {
  return {
    schemaVersion: EMIS_RUNTIME_SCHEMA_VERSION,
    application: {
      id: 'test-app',
      type: 'application',
      version: '1.0.0',
      name: '测试应用',
      pages: [{
        id: 'home-page',
        type: 'page',
        title: '首页',
        route: '/home',
        layout: {
          id: 'home-layout',
          type: 'grid-layout',
          layout: {kind: 'grid', columns: 12},
          children: [widget]
        }
      }]
    }
  };
}

test('parses schema into a normalized AST', () => {
  const parser = new RuntimeSchemaParser();
  const result = parser.parse(schemaWithWidget({id: 'save-button', type: 'button'}));
  assert.equal(result.diagnostics.length, 0);
  assert.equal(result.ast.nodesById.get('save-button').kind, 'widget');
  assert.deepEqual(result.ast.nodesById.get('save-button').source, {
    id: 'save-button',
    type: 'button',
    props: {},
    state: {},
    slots: {},
    events: {},
    actions: {},
    permission: null,
    expression: {},
    style: {},
    children: []
  });
});

test('rejects duplicate node ids before rendering', () => {
  const parser = new RuntimeSchemaParser();
  const schema = schemaWithWidget({
    id: 'duplicate',
    type: 'container',
    children: [{id: 'duplicate', type: 'text'}]
  });
  const result = parser.parse(schema);
  assert.equal(result.ast, undefined);
  assert.ok(result.diagnostics.some(item => item.code === 'ID_DUPLICATE'));
});

test('resolves action inputs through expression providers', async () => {
  const extensions = new RuntimeExtensionRegistry();
  const registrar = extensions.registrar('standard', {
    actions: ['toast'],
    expressions: ['formula']
  });
  let received;
  registrar.expression({
    kind: 'formula',
    evaluate: expression => expression.formula === '1 + 1' ? 2 : undefined
  });
  registrar.action({
    type: 'toast',
    execute: action => {
      received = action.input;
    }
  });
  extensions.assertPluginComplete('standard', {actions: ['toast'], expressions: ['formula']});
  const expressions = new RuntimeExpressionEngine(extensions);
  const actions = new RuntimeActionEngine(extensions, expressions);
  await actions.execute({
    type: 'toast',
    input: {count: {kind: 'formula', formula: '1 + 1'}}
  }, executionContext());
  assert.deepEqual(received, {count: 2});
});

test('rolls back extensions when plugin installation fails', async () => {
  const manager = new RuntimePluginManager();
  const plugin = {
    manifest: {
      id: 'broken-runtime',
      version: '1.0.0',
      contractVersion: EMIS_PLUGIN_CONTRACT_VERSION,
      name: '错误插件',
      components: [],
      routes: [],
      runtime: {actions: ['toast']}
    },
    installRuntime(registrar) {
      registrar.action({type: 'navigate', execute() {}});
    }
  };
  await assert.rejects(
    () => manager.install(plugin, {projectId: '9', apiBaseUrl: '/api'}),
    /manifest 未声明/
  );
  assert.equal(manager.extensions.action('navigate'), undefined);
});

test('scheduler gives interaction work priority over normal work', async () => {
  const scheduler = new CooperativeRuntimeScheduler();
  const order = [];
  const normal = scheduler.schedule('normal', () => order.push('normal'));
  const interaction = scheduler.schedule('interaction', () => order.push('interaction'));
  await Promise.all([normal.done, interaction.done]);
  assert.deepEqual(order, ['interaction', 'normal']);
  scheduler.dispose();
});
