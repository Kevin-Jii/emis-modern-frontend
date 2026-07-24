import type {RuntimeExecutionContext, RuntimeMaybePromise} from './common.js';

export const RUNTIME_EXPRESSION_KINDS = [
  'javascript',
  'json-logic',
  'formula',
  'function',
  'condition',
  'rule',
  'computed',
  'watch'
] as const;

export type RuntimeExpressionKind = typeof RUNTIME_EXPRESSION_KINDS[number];

type RuntimeExpressionBase<TKind extends RuntimeExpressionKind> = {
  kind: TKind;
  id?: string;
  dependencies?: readonly string[];
  fallback?: unknown;
};

export type RuntimeJavaScriptExpression = RuntimeExpressionBase<'javascript'> & {
  source: string;
  sandbox: 'worker' | 'server';
  timeoutMs?: number;
};

export type RuntimeJsonLogicExpression = RuntimeExpressionBase<'json-logic'> & {
  logic: unknown;
};

export type RuntimeFormulaExpression = RuntimeExpressionBase<'formula'> & {
  formula: string;
};

export type RuntimeFunctionExpression = RuntimeExpressionBase<'function'> & {
  name: string;
  arguments?: readonly RuntimeBindable[];
};

export type RuntimeConditionExpression = RuntimeExpressionBase<'condition'> & {
  if: RuntimeExpression;
  then: RuntimeBindable;
  else?: RuntimeBindable;
};

export type RuntimeRuleExpression = RuntimeExpressionBase<'rule'> & {
  rules: readonly RuntimeExpression[];
  mode?: 'all' | 'any';
};

export type RuntimeComputedExpression = RuntimeExpressionBase<'computed'> & {
  expression: RuntimeExpression;
  cache?: boolean;
};

export type RuntimeWatchExpression = RuntimeExpressionBase<'watch'> & {
  expression: RuntimeExpression;
  actionIds: readonly string[];
  immediate?: boolean;
  deep?: boolean;
};

export type RuntimeExpression =
  | RuntimeJavaScriptExpression
  | RuntimeJsonLogicExpression
  | RuntimeFormulaExpression
  | RuntimeFunctionExpression
  | RuntimeConditionExpression
  | RuntimeRuleExpression
  | RuntimeComputedExpression
  | RuntimeWatchExpression;

export type RuntimeBindable<T = unknown> = T | RuntimeExpression;

export type RuntimeExpressionEvaluator = {
  kind: RuntimeExpressionKind | (string & {});
  evaluate(expression: RuntimeExpression, context: RuntimeExecutionContext): RuntimeMaybePromise<unknown>;
};
