export type RuntimeMaybePromise<T> = T | Promise<T>;

export type RuntimeDisposer = () => void | Promise<void>;

export type RuntimeRecord = Record<string, unknown>;

export type RuntimeSeverity = 'info' | 'warning' | 'error';

export type RuntimeDiagnostic = {
  code: string;
  message: string;
  severity: RuntimeSeverity;
  path: string;
  nodeId?: string;
  pluginId?: string;
};

export type RuntimeCancellation = {
  readonly signal?: AbortSignal;
  throwIfAborted?: () => void;
};

export type RuntimeExecutionContext = RuntimeCancellation & {
  applicationId: string;
  pageId?: string;
  widgetId?: string;
  projectId?: string;
  event?: string;
  input?: unknown;
  user?: unknown;
  environment: Readonly<Record<string, unknown>>;
  services: Readonly<Record<string, unknown>>;
  state: RuntimeStateAccessor;
};

export type RuntimeStateAccessor = {
  get(path: string): unknown;
  set(path: string, value: unknown): void;
  patch(path: string, value: RuntimeRecord): void;
  snapshot(path?: string): unknown;
};
