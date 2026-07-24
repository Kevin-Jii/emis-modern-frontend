import type {
  RuntimeActionSchema,
  RuntimeDocumentAst,
  RuntimeExecutionContext,
  RuntimeReactiveEngine,
  RuntimeRenderHost
} from '@emis/plugin-contract';
import {RuntimeActionEngine} from './action-engine.js';
import {RuntimeAiEngine} from './ai-engine.js';
import {RuntimeDatasourceEngine} from './datasource-engine.js';
import {RuntimeExpressionEngine} from './expression-engine.js';
import {RuntimeExtensionRegistry} from './extension-registry.js';
import {RuntimeLifecycleEngine} from './lifecycle-engine.js';
import {RuntimePermissionEngine} from './permission-engine.js';
import {CooperativeRuntimeScheduler} from './scheduler.js';
import {RuntimeSchemaParser} from './schema-parser.js';
import {RuntimeThemeEngine} from './theme-engine.js';
import {RuntimeWorkflowEngine} from './workflow-engine.js';

export type RuntimeKernelState = 'idle' | 'booting' | 'ready' | 'mounting' | 'mounted' | 'unmounting' | 'stopped' | 'error';

export type RuntimeKernelOptions = {
  extensions?: RuntimeExtensionRegistry;
  parser?: RuntimeSchemaParser;
  reactive: RuntimeReactiveEngine;
  renderHost: RuntimeRenderHost;
};

export class RuntimeKernel {
  readonly extensions: RuntimeExtensionRegistry;
  readonly parser: RuntimeSchemaParser;
  readonly lifecycle: RuntimeLifecycleEngine;
  readonly expressions: RuntimeExpressionEngine;
  readonly permissions: RuntimePermissionEngine;
  readonly actions: RuntimeActionEngine;
  readonly datasources: RuntimeDatasourceEngine;
  readonly workflows: RuntimeWorkflowEngine;
  readonly ai: RuntimeAiEngine;
  readonly themes: RuntimeThemeEngine;
  readonly scheduler: CooperativeRuntimeScheduler;
  readonly reactive: RuntimeReactiveEngine;
  readonly renderHost: RuntimeRenderHost;
  state: RuntimeKernelState = 'idle';
  ast?: RuntimeDocumentAst;
  private unmountRender?: () => void | Promise<void>;

  constructor(options: RuntimeKernelOptions) {
    this.extensions = options.extensions || new RuntimeExtensionRegistry();
    this.parser = options.parser || new RuntimeSchemaParser();
    this.reactive = options.reactive;
    this.renderHost = options.renderHost;
    this.lifecycle = new RuntimeLifecycleEngine(this.extensions);
    this.expressions = new RuntimeExpressionEngine(this.extensions);
    this.permissions = new RuntimePermissionEngine(this.extensions);
    this.actions = new RuntimeActionEngine(this.extensions, this.expressions);
    this.datasources = new RuntimeDatasourceEngine(this.extensions, this.expressions, this.permissions);
    this.workflows = new RuntimeWorkflowEngine(this.extensions);
    this.ai = new RuntimeAiEngine(this.extensions);
    this.themes = new RuntimeThemeEngine(this.extensions);
    this.scheduler = new CooperativeRuntimeScheduler();
  }

  async boot(schema: unknown, context: RuntimeExecutionContext) {
    this.assertState(['idle']);
    this.state = 'booting';
    try {
      await this.lifecycle.run('before-parse', context);
      let {ast} = this.parser.parseOrThrow(schema);
      for (const transform of this.extensions.schemaTransforms()) ast = await transform.transform(ast);
      this.ast = ast;
      await this.lifecycle.run('after-parse', context);
      this.state = 'ready';
      return ast;
    } catch (error) {
      this.state = 'error';
      throw error;
    }
  }

  async mount(context: RuntimeExecutionContext) {
    this.assertState(['ready']);
    if (!this.ast) throw new Error('Runtime 尚未解析 Schema');
    this.state = 'mounting';
    try {
      await this.lifecycle.run('before-mount', context);
      const dispose = await this.renderHost.mount(this.ast, context);
      if (dispose) this.unmountRender = dispose;
      await this.lifecycle.run('mounted', context);
      this.state = 'mounted';
    } catch (error) {
      this.state = 'error';
      throw error;
    }
  }

  async submit(actions: readonly RuntimeActionSchema[], context: RuntimeExecutionContext) {
    this.assertState(['mounted']);
    await this.lifecycle.run('before-submit', context);
    const results = await this.actions.executeMany(actions, context);
    await this.lifecycle.run('after-submit', context);
    return results;
  }

  async unmount(context: RuntimeExecutionContext) {
    if (this.state === 'stopped' || this.state === 'idle') return;
    this.assertState(['ready', 'mounted', 'error']);
    this.state = 'unmounting';
    const errors: unknown[] = [];
    try {
      await this.lifecycle.run('before-unmount', context);
      await this.unmountRender?.();
      await this.lifecycle.run('unmounted', context);
      await this.lifecycle.dispose();
      this.scheduler.dispose();
    } catch (error) {
      errors.push(error);
    } finally {
      this.unmountRender = undefined;
      this.ast = undefined;
      this.state = errors.length ? 'error' : 'stopped';
    }
    if (errors.length) throw new AggregateError(errors, 'Runtime 卸载失败');
  }

  private assertState(allowed: readonly RuntimeKernelState[]) {
    if (!allowed.includes(this.state)) {
      throw new Error(`Runtime 当前状态 ${this.state} 不允许此操作，期望状态：${allowed.join('、')}`);
    }
  }
}
