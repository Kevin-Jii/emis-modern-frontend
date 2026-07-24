import type {EmisPluginDefinition, EmisPluginHostContext, RuntimeDisposer} from '@emis/plugin-contract';
import {RuntimeExtensionRegistry} from './extension-registry.js';

type InstalledPlugin<TContext extends EmisPluginHostContext> = {
  definition: EmisPluginDefinition<TContext>;
  dispose?: RuntimeDisposer;
};

export class RuntimePluginManager<TContext extends EmisPluginHostContext = EmisPluginHostContext> {
  private readonly installed = new Map<string, InstalledPlugin<TContext>>();

  constructor(readonly extensions = new RuntimeExtensionRegistry()) {}

  async install(definition: EmisPluginDefinition<TContext>, context: TContext) {
    const {id, runtime = {}} = definition.manifest;
    if (this.installed.has(id)) throw new Error(`Runtime 插件 ${id} 已安装`);
    if (!definition.installRuntime) {
      const contributionCount = Object.values(runtime).reduce((total, items) => total + (items?.length || 0), 0);
      if (contributionCount) throw new Error(`插件 ${id} 声明了 Runtime 扩展，但没有提供 installRuntime`);
      this.installed.set(id, {definition});
      return;
    }

    try {
      const registrar = this.extensions.registrar(id, runtime);
      const dispose = await definition.installRuntime(registrar, context);
      this.extensions.assertPluginComplete(id, runtime);
      this.installed.set(id, {definition, ...(dispose ? {dispose} : {})});
    } catch (error) {
      this.extensions.unregisterPlugin(id);
      throw error;
    }
  }

  async uninstall(pluginId: string) {
    const installed = this.installed.get(pluginId);
    if (!installed) return;
    try {
      await installed.dispose?.();
    } finally {
      this.extensions.unregisterPlugin(pluginId);
      this.installed.delete(pluginId);
    }
  }

  manifests() {
    return [...this.installed.values()].map(item => item.definition.manifest);
  }
}
