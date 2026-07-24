import type {
  EmisRuntimeContributionManifest,
  EmisRuntimePluginRegistrar,
  RuntimeActionHandler,
  RuntimeAiProvider,
  RuntimeDatasourceAdapter,
  RuntimeExpressionEvaluator,
  RuntimeLifecycleHook,
  RuntimePermissionProvider,
  RuntimeSchemaTransform,
  RuntimeThemeSchema,
  RuntimeWidgetRenderer,
  RuntimeWorkflowProvider
} from '@emis/plugin-contract';

type Owned<T> = {
  pluginId: string;
  value: T;
};

type DeclarationKey = keyof EmisRuntimeContributionManifest;

function rendererKey(renderer: RuntimeWidgetRenderer) {
  return `${renderer.framework}:${renderer.type}`;
}

function assertKey(value: string, label: string) {
  if (!value.trim()) throw new Error(`${label} 不能为空`);
}

export class RuntimeExtensionRegistry {
  private readonly widgets = new Map<string, Owned<RuntimeWidgetRenderer>>();
  private readonly actions = new Map<string, Owned<RuntimeActionHandler>>();
  private readonly datasources = new Map<string, Owned<RuntimeDatasourceAdapter>>();
  private readonly expressions = new Map<string, Owned<RuntimeExpressionEvaluator>>();
  private readonly permissions = new Map<string, Owned<RuntimePermissionProvider>>();
  private readonly themes = new Map<string, Owned<RuntimeThemeSchema>>();
  private readonly workflows = new Map<string, Owned<RuntimeWorkflowProvider>>();
  private readonly aiProviders = new Map<string, Owned<RuntimeAiProvider>>();
  private readonly transforms = new Map<string, Owned<RuntimeSchemaTransform>>();
  private readonly lifecycleHooks: Owned<RuntimeLifecycleHook>[] = [];

  registrar(pluginId: string, declarations: EmisRuntimeContributionManifest = {}): EmisRuntimePluginRegistrar {
    assertKey(pluginId, '插件 ID');
    return {
      widget: renderer => this.registerWidget(pluginId, declarations, renderer),
      action: handler => this.registerOwned(this.actions, pluginId, declarations, 'actions', handler.type, handler),
      datasource: adapter => this.registerOwned(
        this.datasources, pluginId, declarations, 'datasources', adapter.kind, adapter
      ),
      expression: evaluator => this.registerOwned(
        this.expressions, pluginId, declarations, 'expressions', evaluator.kind, evaluator
      ),
      permission: provider => this.registerOwned(
        this.permissions, pluginId, declarations, 'permissions', provider.kind, provider
      ),
      theme: theme => this.registerOwned(this.themes, pluginId, declarations, 'themes', theme.id, theme),
      workflow: provider => this.registerOwned(
        this.workflows, pluginId, declarations, 'workflows', provider.type, provider
      ),
      ai: provider => this.registerOwned(
        this.aiProviders, pluginId, declarations, 'aiProviders', provider.id, provider
      ),
      transform: transform => this.registerOwned(
        this.transforms, pluginId, declarations, 'transforms', transform.id, transform
      ),
      lifecycle: hook => this.registerLifecycle(pluginId, declarations, hook)
    };
  }

  unregisterPlugin(pluginId: string) {
    for (const registry of [
      this.widgets,
      this.actions,
      this.datasources,
      this.expressions,
      this.permissions,
      this.themes,
      this.workflows,
      this.aiProviders,
      this.transforms
    ]) {
      for (const [key, extension] of registry) {
        if (extension.pluginId === pluginId) registry.delete(key);
      }
    }
    for (let index = this.lifecycleHooks.length - 1; index >= 0; index -= 1) {
      if (this.lifecycleHooks[index]?.pluginId === pluginId) this.lifecycleHooks.splice(index, 1);
    }
  }

  assertPluginComplete(pluginId: string, declarations: EmisRuntimeContributionManifest = {}) {
    const checks: Array<[DeclarationKey, readonly string[] | undefined, Map<string, Owned<unknown>>]> = [
      ['actions', declarations.actions, this.actions],
      ['datasources', declarations.datasources, this.datasources],
      ['expressions', declarations.expressions, this.expressions],
      ['permissions', declarations.permissions, this.permissions],
      ['themes', declarations.themes, this.themes],
      ['workflows', declarations.workflows, this.workflows],
      ['aiProviders', declarations.aiProviders, this.aiProviders],
      ['transforms', declarations.transforms, this.transforms]
    ];
    for (const [kind, keys, registry] of checks) {
      const missing = (keys || []).filter(key => registry.get(key)?.pluginId !== pluginId);
      if (missing.length) throw new Error(`插件 ${pluginId} 未安装已声明的 ${kind}: ${missing.join('、')}`);
    }

    for (const widgetType of declarations.widgets || []) {
      const registered = [...this.widgets.values()].some(
        item => item.pluginId === pluginId && item.value.type === widgetType
      );
      if (!registered) throw new Error(`插件 ${pluginId} 未安装已声明的 widgets: ${widgetType}`);
    }
    for (const lifecycleName of declarations.lifecycle || []) {
      const registered = this.lifecycleHooks.some(
        item => item.pluginId === pluginId && item.value.name === lifecycleName
      );
      if (!registered) throw new Error(`插件 ${pluginId} 未安装已声明的 lifecycle: ${lifecycleName}`);
    }
  }

  widget(framework: string, type: string) {
    return this.widgets.get(`${framework}:${type}`)?.value;
  }

  action(type: string) {
    return this.actions.get(type)?.value;
  }

  datasource(kind: string) {
    return this.datasources.get(kind)?.value;
  }

  expression(kind: string) {
    return this.expressions.get(kind)?.value;
  }

  permission(kind: string) {
    return this.permissions.get(kind)?.value;
  }

  theme(id: string) {
    return this.themes.get(id)?.value;
  }

  workflow(type: string) {
    return this.workflows.get(type)?.value;
  }

  ai(id: string) {
    return this.aiProviders.get(id)?.value;
  }

  schemaTransforms() {
    return [...this.transforms.values()]
      .map(item => item.value)
      .sort((left, right) => (left.order || 0) - (right.order || 0));
  }

  lifecycle(name: RuntimeLifecycleHook['name']) {
    return this.lifecycleHooks
      .filter(item => item.value.name === name)
      .map(item => item.value)
      .sort((left, right) => (left.order || 0) - (right.order || 0));
  }

  private registerWidget(
    pluginId: string,
    declarations: EmisRuntimeContributionManifest,
    renderer: RuntimeWidgetRenderer
  ) {
    assertKey(renderer.framework, 'Widget renderer framework');
    this.assertDeclared(pluginId, declarations, 'widgets', renderer.type);
    const key = rendererKey(renderer);
    this.register(this.widgets, key, pluginId, renderer, `Widget renderer ${key}`);
  }

  private registerLifecycle(
    pluginId: string,
    declarations: EmisRuntimeContributionManifest,
    hook: RuntimeLifecycleHook
  ) {
    this.assertDeclared(pluginId, declarations, 'lifecycle', hook.name);
    this.lifecycleHooks.push({pluginId, value: hook});
  }

  private registerOwned<T>(
    registry: Map<string, Owned<T>>,
    pluginId: string,
    declarations: EmisRuntimeContributionManifest,
    declaration: DeclarationKey,
    key: string,
    value: T
  ) {
    this.assertDeclared(pluginId, declarations, declaration, key);
    this.register(registry, key, pluginId, value, `${String(declaration)} ${key}`);
  }

  private register<T>(
    registry: Map<string, Owned<T>>,
    key: string,
    pluginId: string,
    value: T,
    label: string
  ) {
    assertKey(key, label);
    const existing = registry.get(key);
    if (existing) throw new Error(`${label} 已由插件 ${existing.pluginId} 注册`);
    registry.set(key, {pluginId, value});
  }

  private assertDeclared(
    pluginId: string,
    declarations: EmisRuntimeContributionManifest,
    declaration: DeclarationKey,
    key: string
  ) {
    const declared = declarations[declaration] as readonly string[] | undefined;
    if (!declared?.includes(key)) {
      throw new Error(`插件 ${pluginId} 注册了 manifest 未声明的 ${String(declaration)}: ${key}`);
    }
  }
}
