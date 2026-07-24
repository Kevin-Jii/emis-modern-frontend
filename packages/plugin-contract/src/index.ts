import type {
  EmisRuntimeContributionManifest,
  EmisRuntimePluginRegistrar,
  RuntimeDisposer,
  RuntimeMaybePromise
} from './runtime/index.js';

export const EMIS_PLUGIN_CONTRACT_VERSION = '1.0.0' as const;

export type EmisPluginPermission = {
  module: string;
  actions: readonly ('query' | 'create' | 'update' | 'delete' | 'execute')[];
};

export type EmisPluginComponent = {
  key: string;
  label: string;
  permissionModule?: string;
  description?: string;
};

export type EmisPluginRoute = {
  key: string;
  path: string;
  title: string;
  componentKey: string;
  iconKey?: string;
  order?: number;
  permissionModule?: string;
  navigationVisible?: boolean;
  patientContextRequired?: boolean;
};

export type EmisPluginManifest = {
  id: string;
  version: string;
  contractVersion: typeof EMIS_PLUGIN_CONTRACT_VERSION;
  name: string;
  description?: string;
  components: readonly EmisPluginComponent[];
  routes: readonly EmisPluginRoute[];
  permissions?: readonly EmisPluginPermission[];
  capabilities?: readonly string[];
  runtime?: EmisRuntimeContributionManifest;
};

export type EmisPluginHostContext = {
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
  user?: unknown;
  services?: Readonly<Record<string, unknown>>;
};

export type EmisPluginDefinition<TContext extends EmisPluginHostContext = EmisPluginHostContext> = {
  manifest: EmisPluginManifest;
  setup?: (context: TContext) => void | Promise<void>;
  teardown?: () => void | Promise<void>;
  installRuntime?: (
    registrar: EmisRuntimePluginRegistrar,
    context: TContext
  ) => RuntimeMaybePromise<void | RuntimeDisposer>;
};

export type EmisPluginComponentAdapter<TComponent = unknown> = {
  pluginId: string;
  framework: string;
  components: Readonly<Record<string, TComponent>>;
};

export type EmisPluginState = 'registered' | 'activating' | 'active' | 'deactivating' | 'error';

export type EmisPluginSnapshot = {
  manifest: EmisPluginManifest;
  state: EmisPluginState;
  error?: string;
};

export * from './runtime/index.js';
