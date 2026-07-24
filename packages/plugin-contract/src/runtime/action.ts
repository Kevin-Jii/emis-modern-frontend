import type {RuntimeExecutionContext, RuntimeMaybePromise, RuntimeRecord} from './common.js';
import type {RuntimeBindable, RuntimeExpression} from './expression.js';

export const RUNTIME_BUILTIN_ACTIONS = [
  'open-dialog',
  'open-drawer',
  'navigate',
  'call-api',
  'toast',
  'refresh-table',
  'refresh-form',
  'download',
  'upload',
  'print',
  'clipboard',
  'emit-event'
] as const;

export type RuntimeBuiltinActionType = typeof RUNTIME_BUILTIN_ACTIONS[number];
export type RuntimeActionType = RuntimeBuiltinActionType | (string & {});

export type RuntimeActionSchema = {
  id?: string;
  type: RuntimeActionType;
  input?: Readonly<Record<string, RuntimeBindable>>;
  when?: RuntimeExpression;
  timeoutMs?: number;
  errorPolicy?: 'stop' | 'continue' | 'rollback';
  onSuccess?: readonly RuntimeActionSchema[];
  onError?: readonly RuntimeActionSchema[];
  metadata?: RuntimeRecord;
};

export type RuntimeActionResult = {
  status: 'success' | 'skipped' | 'failed';
  action: RuntimeActionSchema;
  data?: unknown;
  error?: unknown;
  durationMs: number;
};

export type RuntimeActionHandler = {
  type: RuntimeActionType;
  execute(action: RuntimeActionSchema, context: RuntimeExecutionContext): RuntimeMaybePromise<unknown>;
  rollback?(action: RuntimeActionSchema, result: RuntimeActionResult, context: RuntimeExecutionContext): RuntimeMaybePromise<void>;
};
