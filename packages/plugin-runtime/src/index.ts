import {
  EMIS_PLUGIN_CONTRACT_VERSION,
  type EmisPluginComponentAdapter,
  type EmisPluginDefinition,
  type EmisPluginHostContext,
  type EmisPluginManifest,
  type EmisPluginSnapshot,
  type EmisPluginState
} from '@emis/plugin-contract';

type RegisteredPlugin<TContext extends EmisPluginHostContext> = {
  definition: EmisPluginDefinition<TContext>;
  state: EmisPluginState;
  error?: string;
};

function adapterKey(pluginId: string, framework: string) {
  return `${pluginId}:${framework}`;
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

function assertIdentifier(value: string, field: string) {
  if (!/^[a-z][a-z0-9-]*$/.test(value)) {
    throw new Error(`${field} 必须使用小写字母、数字和连字符`);
  }
}

function validateManifest(manifest: EmisPluginManifest) {
  assertIdentifier(manifest.id, '插件 ID');
  if (!manifest.version.trim()) throw new Error(`插件 ${manifest.id} 缺少版本号`);
  if (manifest.contractVersion !== EMIS_PLUGIN_CONTRACT_VERSION) {
    throw new Error(
      `插件 ${manifest.id} 使用契约 ${manifest.contractVersion}，宿主要求 ${EMIS_PLUGIN_CONTRACT_VERSION}`
    );
  }

  const componentKeys = new Set<string>();
  for (const component of manifest.components) {
    if (!component.key.trim()) throw new Error(`插件 ${manifest.id} 包含空组件键`);
    if (componentKeys.has(component.key)) throw new Error(`插件 ${manifest.id} 重复声明组件 ${component.key}`);
    componentKeys.add(component.key);
  }

  const routeKeys = new Set<string>();
  const routePaths = new Set<string>();
  for (const route of manifest.routes) {
    if (routeKeys.has(route.key)) throw new Error(`插件 ${manifest.id} 重复声明路由 ${route.key}`);
    if (routePaths.has(route.path)) throw new Error(`插件 ${manifest.id} 重复声明路径 ${route.path}`);
    if (!componentKeys.has(route.componentKey)) {
      throw new Error(`插件 ${manifest.id} 的路由 ${route.key} 引用了未声明组件 ${route.componentKey}`);
    }
    routeKeys.add(route.key);
    routePaths.add(route.path);
  }

  for (const [kind, keys] of Object.entries(manifest.runtime || {})) {
    if (!Array.isArray(keys)) continue;
    const duplicates = keys.filter((key, index) => keys.indexOf(key) !== index);
    if (duplicates.length) {
      throw new Error(`插件 ${manifest.id} 重复声明 Runtime ${kind}: ${[...new Set(duplicates)].join('、')}`);
    }
  }
}

export class EmisPluginRegistry<
  TComponent = unknown,
  TContext extends EmisPluginHostContext = EmisPluginHostContext
> {
  private readonly plugins = new Map<string, RegisteredPlugin<TContext>>();
  private readonly adapters = new Map<string, EmisPluginComponentAdapter<TComponent>>();

  register(definition: EmisPluginDefinition<TContext>) {
    validateManifest(definition.manifest);
    const {id} = definition.manifest;
    if (this.plugins.has(id)) throw new Error(`插件 ${id} 已注册`);

    const occupiedComponents = new Set(
      [...this.plugins.values()].flatMap(item => item.definition.manifest.components.map(component => component.key))
    );
    for (const component of definition.manifest.components) {
      if (occupiedComponents.has(component.key)) throw new Error(`组件键 ${component.key} 已被其他插件占用`);
    }

    this.plugins.set(id, {definition, state: 'registered'});
    return this.snapshot(id);
  }

  async unregister(pluginId: string) {
    const item = this.requiredPlugin(pluginId);
    if (item.state === 'active') await this.deactivate(pluginId);
    for (const key of this.adapters.keys()) {
      if (key.startsWith(`${pluginId}:`)) this.adapters.delete(key);
    }
    this.plugins.delete(pluginId);
  }

  registerAdapter(adapter: EmisPluginComponentAdapter<TComponent>) {
    const plugin = this.requiredPlugin(adapter.pluginId);
    if (!adapter.framework.trim()) throw new Error(`插件 ${adapter.pluginId} 的适配器缺少框架名称`);
    const declared = new Set(plugin.definition.manifest.components.map(component => component.key));
    for (const componentKey of Object.keys(adapter.components)) {
      if (!declared.has(componentKey)) {
        throw new Error(`适配器 ${adapter.pluginId}:${adapter.framework} 提供了未声明组件 ${componentKey}`);
      }
    }
    const missing = [...declared].filter(componentKey => !(componentKey in adapter.components));
    if (missing.length) {
      throw new Error(`适配器 ${adapter.pluginId}:${adapter.framework} 缺少组件 ${missing.join('、')}`);
    }
    const key = adapterKey(adapter.pluginId, adapter.framework);
    if (this.adapters.has(key)) throw new Error(`适配器 ${key} 已注册`);
    this.adapters.set(key, adapter);
  }

  async activate(pluginId: string, context: TContext) {
    const item = this.requiredPlugin(pluginId);
    if (item.state === 'active') return this.snapshot(pluginId);
    if (item.state === 'activating' || item.state === 'deactivating') {
      throw new Error(`插件 ${pluginId} 正在切换状态`);
    }
    item.state = 'activating';
    item.error = undefined;
    try {
      await item.definition.setup?.(context);
      item.state = 'active';
    } catch (error) {
      item.state = 'error';
      item.error = errorMessage(error);
      throw error;
    }
    return this.snapshot(pluginId);
  }

  async deactivate(pluginId: string) {
    const item = this.requiredPlugin(pluginId);
    if (item.state !== 'active' && item.state !== 'error') return this.snapshot(pluginId);
    item.state = 'deactivating';
    try {
      await item.definition.teardown?.();
      item.state = 'registered';
      item.error = undefined;
    } catch (error) {
      item.state = 'error';
      item.error = errorMessage(error);
      throw error;
    }
    return this.snapshot(pluginId);
  }

  resolveComponent(pluginId: string, framework: string, componentKey: string) {
    this.requiredPlugin(pluginId);
    return this.adapters.get(adapterKey(pluginId, framework))?.components[componentKey];
  }

  resolveComponentByKey(framework: string, componentKey: string) {
    for (const plugin of this.plugins.values()) {
      if (!plugin.definition.manifest.components.some(component => component.key === componentKey)) continue;
      return this.resolveComponent(plugin.definition.manifest.id, framework, componentKey);
    }
    return undefined;
  }

  componentsFor(framework: string) {
    const components: Record<string, TComponent> = {};
    for (const plugin of this.plugins.values()) {
      const adapter = this.adapters.get(adapterKey(plugin.definition.manifest.id, framework));
      if (adapter) Object.assign(components, adapter.components);
    }
    return components;
  }

  manifests() {
    return [...this.plugins.values()].map(item => item.definition.manifest);
  }

  snapshot(pluginId: string): EmisPluginSnapshot {
    const item = this.requiredPlugin(pluginId);
    return {manifest: item.definition.manifest, state: item.state, ...(item.error ? {error: item.error} : {})};
  }

  snapshots() {
    return [...this.plugins.keys()].map(pluginId => this.snapshot(pluginId));
  }

  private requiredPlugin(pluginId: string) {
    const item = this.plugins.get(pluginId);
    if (!item) throw new Error(`插件 ${pluginId} 未注册`);
    return item;
  }
}

export * from '@emis/plugin-contract';
export * from './runtime/index.js';
