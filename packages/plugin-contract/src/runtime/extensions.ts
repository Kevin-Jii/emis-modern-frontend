import type {RuntimeActionHandler} from './action.js';
import type {RuntimeDisposer, RuntimeExecutionContext, RuntimeMaybePromise, RuntimeRecord} from './common.js';
import type {RuntimeDatasourceAdapter} from './datasource.js';
import type {RuntimeExpressionEvaluator} from './expression.js';
import type {RuntimePermissionProvider} from './permission.js';
import type {RuntimeAstNode, RuntimeDocumentAst, RuntimeLifecycleName, RuntimeThemeSchema, RuntimeWorkflowSchema} from './schema.js';

export type RuntimeWidgetRenderContext = RuntimeExecutionContext & {
  renderChildren(node: RuntimeAstNode): unknown;
  renderSlot(node: RuntimeAstNode, slot: string): unknown;
};

export type RuntimeWidgetRenderer = {
  type: string;
  framework: string;
  render(node: RuntimeAstNode, context: RuntimeWidgetRenderContext): unknown;
};

export type RuntimeSchemaTransform = {
  id: string;
  order?: number;
  transform(ast: RuntimeDocumentAst): RuntimeMaybePromise<RuntimeDocumentAst>;
};

export type RuntimeLifecycleHook = {
  name: RuntimeLifecycleName;
  order?: number;
  execute(context: RuntimeExecutionContext): RuntimeMaybePromise<void | RuntimeDisposer>;
};

export type RuntimeWorkflowProvider = {
  type: string;
  start(workflow: RuntimeWorkflowSchema, context: RuntimeExecutionContext): RuntimeMaybePromise<unknown>;
  resume?(instanceId: string, input: unknown, context: RuntimeExecutionContext): RuntimeMaybePromise<unknown>;
  cancel?(instanceId: string, context: RuntimeExecutionContext): RuntimeMaybePromise<void>;
};

export type RuntimeAiProvider = {
  id: string;
  invoke(input: RuntimeRecord, context: RuntimeExecutionContext): RuntimeMaybePromise<unknown>;
};

export type RuntimeReactiveEngine = {
  state<T extends object>(initial: T): T;
  computed<T>(read: () => T): {readonly value: T};
  watch(read: () => unknown, listener: (value: unknown, previous: unknown) => void): RuntimeDisposer;
  batch<T>(operation: () => T): T;
};

export type RuntimeRenderHost = {
  framework: string;
  mount(ast: RuntimeDocumentAst, context: RuntimeExecutionContext): RuntimeMaybePromise<RuntimeDisposer | void>;
};

export type EmisRuntimeContributionManifest = {
  widgets?: readonly string[];
  actions?: readonly string[];
  datasources?: readonly string[];
  expressions?: readonly string[];
  permissions?: readonly string[];
  themes?: readonly string[];
  workflows?: readonly string[];
  aiProviders?: readonly string[];
  transforms?: readonly string[];
  lifecycle?: readonly RuntimeLifecycleName[];
};

export type EmisRuntimePluginRegistrar = {
  widget(renderer: RuntimeWidgetRenderer): void;
  action(handler: RuntimeActionHandler): void;
  datasource(adapter: RuntimeDatasourceAdapter): void;
  expression(evaluator: RuntimeExpressionEvaluator): void;
  permission(provider: RuntimePermissionProvider): void;
  theme(theme: RuntimeThemeSchema): void;
  workflow(provider: RuntimeWorkflowProvider): void;
  ai(provider: RuntimeAiProvider): void;
  transform(transform: RuntimeSchemaTransform): void;
  lifecycle(hook: RuntimeLifecycleHook): void;
};
