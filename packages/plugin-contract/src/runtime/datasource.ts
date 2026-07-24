import type {RuntimeExecutionContext, RuntimeMaybePromise, RuntimeRecord} from './common.js';
import type {RuntimeBindable} from './expression.js';
import type {RuntimePermissionRequirement} from './permission.js';

export const RUNTIME_DATASOURCE_KINDS = [
  'rest',
  'graphql',
  'nestjs',
  'websocket',
  'mqtt',
  'sse',
  'local-storage',
  'indexed-db'
] as const;

export type RuntimeDatasourceKind = typeof RUNTIME_DATASOURCE_KINDS[number];

export type RuntimeDatasourceSchema = {
  id: string;
  kind: RuntimeDatasourceKind | (string & {});
  operation?: string;
  endpoint?: RuntimeBindable<string>;
  params?: Readonly<Record<string, RuntimeBindable>>;
  headers?: Readonly<Record<string, RuntimeBindable<string>>>;
  body?: RuntimeBindable;
  config?: RuntimeRecord;
  credentialRef?: string;
  cache?: {
    strategy: 'none' | 'memory' | 'query';
    key?: string;
    staleTimeMs?: number;
  };
  retry?: {
    attempts: number;
    backoffMs?: number;
  };
  permission?: RuntimePermissionRequirement;
};

export type RuntimeDatasourceRequest = {
  source: RuntimeDatasourceSchema;
  input?: RuntimeRecord;
};

export type RuntimeDatasourceSubscription = {
  unsubscribe(): void | Promise<void>;
};

export type RuntimeDatasourceAdapter = {
  kind: RuntimeDatasourceKind | (string & {});
  query(request: RuntimeDatasourceRequest, context: RuntimeExecutionContext): RuntimeMaybePromise<unknown>;
  mutate?(request: RuntimeDatasourceRequest, context: RuntimeExecutionContext): RuntimeMaybePromise<unknown>;
  subscribe?(
    request: RuntimeDatasourceRequest,
    context: RuntimeExecutionContext,
    observer: (value: unknown) => void
  ): RuntimeMaybePromise<RuntimeDatasourceSubscription>;
};
