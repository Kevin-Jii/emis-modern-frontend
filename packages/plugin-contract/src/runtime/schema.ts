import type {RuntimeActionSchema} from './action.js';
import type {RuntimeDiagnostic, RuntimeRecord} from './common.js';
import type {RuntimeDatasourceSchema} from './datasource.js';
import type {RuntimeBindable, RuntimeExpression} from './expression.js';
import type {RuntimePermissionRequirement} from './permission.js';

export const EMIS_RUNTIME_SCHEMA_VERSION = '1.0.0' as const;

export const RUNTIME_EVENT_NAMES = [
  'click',
  'change',
  'input',
  'focus',
  'blur',
  'mount',
  'unmount',
  'before-submit',
  'after-submit'
] as const;

export type RuntimeEventName = typeof RUNTIME_EVENT_NAMES[number] | (string & {});

export type RuntimeEventBinding = {
  actions: readonly RuntimeActionSchema[];
  when?: RuntimeExpression;
  debounceMs?: number;
  throttleMs?: number;
  preventDefault?: boolean;
  stopPropagation?: boolean;
};

export type RuntimeStyleSchema = {
  class?: RuntimeBindable<string | readonly string[]>;
  css?: Readonly<Record<string, RuntimeBindable<string | number | undefined>>>;
  tokens?: Readonly<Record<string, RuntimeBindable<string | number>>>;
  responsive?: Readonly<Record<string, RuntimeStyleSchema>>;
};

export type RuntimeWidgetSchema = {
  id: string;
  type: string;
  props: Readonly<Record<string, RuntimeBindable>>;
  state: Readonly<Record<string, RuntimeBindable>>;
  slots: Readonly<Record<string, readonly RuntimeWidgetSchema[]>>;
  events: Readonly<Record<string, RuntimeEventBinding>>;
  actions: Readonly<Record<string, readonly RuntimeActionSchema[]>>;
  permission: RuntimePermissionRequirement | null;
  expression: Readonly<Record<string, RuntimeExpression>>;
  style: RuntimeStyleSchema;
  children: readonly RuntimeWidgetSchema[];
};

export type RuntimeWidgetSchemaInput = Pick<RuntimeWidgetSchema, 'id' | 'type'>
  & Partial<Omit<RuntimeWidgetSchema, 'id' | 'type' | 'children' | 'slots'>>
  & {
    children?: readonly RuntimeWidgetSchemaInput[];
    slots?: Readonly<Record<string, readonly RuntimeWidgetSchemaInput[]>>;
  };

export type RuntimeLayoutSchema = RuntimeWidgetSchema & {
  layout: {
    kind: 'flow' | 'grid' | 'flex' | 'absolute' | 'tabs' | 'split' | (string & {});
    columns?: number;
    gap?: number | string;
    areas?: readonly string[];
  };
};

export type RuntimeLayoutSchemaInput = RuntimeWidgetSchemaInput & {
  layout: RuntimeLayoutSchema['layout'];
};

export type RuntimeLifecycleName =
  | 'before-parse'
  | 'after-parse'
  | 'before-mount'
  | 'mounted'
  | 'before-update'
  | 'updated'
  | 'before-unmount'
  | 'unmounted'
  | 'before-submit'
  | 'after-submit'
  | 'error';

export type RuntimeLifecycleSchema = Partial<Record<RuntimeLifecycleName, readonly RuntimeActionSchema[]>>;

export type RuntimePageSchema = {
  id: string;
  type: 'page';
  title: RuntimeBindable<string>;
  route: string;
  layout: RuntimeLayoutSchema;
  state: Readonly<Record<string, RuntimeBindable>>;
  datasources: readonly RuntimeDatasourceSchema[];
  actions: Readonly<Record<string, readonly RuntimeActionSchema[]>>;
  permission: RuntimePermissionRequirement | null;
  lifecycle: RuntimeLifecycleSchema;
  metadata?: RuntimeRecord;
};

export type RuntimePageSchemaInput = Omit<RuntimePageSchema, 'layout' | 'state' | 'datasources' | 'actions' | 'permission' | 'lifecycle'> & {
  layout: RuntimeLayoutSchemaInput;
  state?: RuntimePageSchema['state'];
  datasources?: RuntimePageSchema['datasources'];
  actions?: RuntimePageSchema['actions'];
  permission?: RuntimePageSchema['permission'];
  lifecycle?: RuntimePageSchema['lifecycle'];
};

export type RuntimeThemeSchema = {
  id: string;
  tokens: Readonly<Record<string, string | number>>;
  modes?: Readonly<Record<string, Readonly<Record<string, string | number>>>>;
  widgetDefaults?: Readonly<Record<string, RuntimeRecord>>;
};

export type RuntimeWorkflowNode = {
  id: string;
  type: 'start' | 'end' | 'action' | 'decision' | 'parallel' | 'wait' | 'human-task' | (string & {});
  action?: RuntimeActionSchema;
  condition?: RuntimeExpression;
  config?: RuntimeRecord;
};

export type RuntimeWorkflowSchema = {
  id: string;
  version: string;
  engine?: string;
  nodes: readonly RuntimeWorkflowNode[];
  edges: readonly {
    id: string;
    from: string;
    to: string;
    when?: RuntimeExpression;
  }[];
};

export type RuntimeAiSchema = {
  enabled: boolean;
  provider: string;
  model?: string;
  tools?: readonly string[];
  policy?: {
    requireConfirmation?: readonly string[];
    redactPaths?: readonly string[];
    audit?: boolean;
  };
};

export type RuntimeApplicationSchema = {
  id: string;
  type: 'application';
  version: string;
  name: string;
  pages: readonly RuntimePageSchema[];
  state: Readonly<Record<string, RuntimeBindable>>;
  datasources: readonly RuntimeDatasourceSchema[];
  actions: Readonly<Record<string, readonly RuntimeActionSchema[]>>;
  permission: RuntimePermissionRequirement | null;
  lifecycle: RuntimeLifecycleSchema;
  plugins: readonly {id: string; version?: string; config?: RuntimeRecord}[];
  theme?: RuntimeThemeSchema;
  workflows?: readonly RuntimeWorkflowSchema[];
  ai?: RuntimeAiSchema;
  metadata?: RuntimeRecord;
};

export type RuntimeApplicationSchemaInput = Omit<RuntimeApplicationSchema, 'pages' | 'state' | 'datasources' | 'actions' | 'permission' | 'lifecycle' | 'plugins'> & {
  pages: readonly RuntimePageSchemaInput[];
  state?: RuntimeApplicationSchema['state'];
  datasources?: RuntimeApplicationSchema['datasources'];
  actions?: RuntimeApplicationSchema['actions'];
  permission?: RuntimeApplicationSchema['permission'];
  lifecycle?: RuntimeApplicationSchema['lifecycle'];
  plugins?: RuntimeApplicationSchema['plugins'];
};

export type RuntimeSchemaDocument = {
  schemaVersion: typeof EMIS_RUNTIME_SCHEMA_VERSION;
  application: RuntimeApplicationSchema;
};

export type RuntimeSchemaDocumentInput = {
  schemaVersion: typeof EMIS_RUNTIME_SCHEMA_VERSION;
  application: RuntimeApplicationSchemaInput;
};

export type RuntimeAstNodeKind = 'application' | 'page' | 'layout' | 'widget';

export type RuntimeAstNode = {
  id: string;
  kind: RuntimeAstNodeKind;
  path: string;
  type: string;
  source: RuntimeApplicationSchema | RuntimePageSchema | RuntimeWidgetSchema;
  children: readonly RuntimeAstNode[];
  slots: Readonly<Record<string, readonly RuntimeAstNode[]>>;
};

export type RuntimeDocumentAst = {
  schemaVersion: typeof EMIS_RUNTIME_SCHEMA_VERSION;
  application: RuntimeAstNode;
  pages: readonly RuntimeAstNode[];
  nodesById: ReadonlyMap<string, RuntimeAstNode>;
};

export type RuntimeParseResult = {
  ast?: RuntimeDocumentAst;
  schema?: RuntimeSchemaDocument;
  diagnostics: readonly RuntimeDiagnostic[];
};
