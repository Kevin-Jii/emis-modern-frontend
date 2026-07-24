import type {RuntimeExecutionContext, RuntimeMaybePromise, RuntimeRecord} from './common.js';
import type {RuntimeExpression} from './expression.js';

export const RUNTIME_PERMISSION_KINDS = [
  'rbac',
  'abac',
  'field',
  'button',
  'page',
  'menu',
  'data'
] as const;

export type RuntimePermissionKind = typeof RUNTIME_PERMISSION_KINDS[number];

export type RuntimePermissionPolicy = {
  id: string;
  kind: RuntimePermissionKind | (string & {});
  resource: string;
  action: string;
  effect?: 'allow' | 'deny';
  roles?: readonly string[];
  attributes?: RuntimeRecord;
  condition?: RuntimeExpression;
  fields?: readonly string[];
  dataScope?: RuntimeRecord;
};

export type RuntimePermissionRequirement = {
  all?: readonly RuntimePermissionPolicy[];
  any?: readonly RuntimePermissionPolicy[];
  not?: readonly RuntimePermissionPolicy[];
};

export type RuntimePermissionDecision = {
  allowed: boolean;
  visible: boolean;
  enabled: boolean;
  readonly: boolean;
  fields?: Readonly<Record<string, 'hidden' | 'readonly' | 'editable'>>;
  dataScope?: RuntimeRecord;
  reasons: readonly string[];
};

export type RuntimePermissionProvider = {
  kind: RuntimePermissionKind | (string & {});
  evaluate(
    policy: RuntimePermissionPolicy,
    context: RuntimeExecutionContext
  ): RuntimeMaybePromise<RuntimePermissionDecision>;
};
