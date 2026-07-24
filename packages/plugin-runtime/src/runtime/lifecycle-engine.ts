import type {
  RuntimeDisposer,
  RuntimeExecutionContext,
  RuntimeLifecycleName
} from '@emis/plugin-contract';
import {RuntimeExtensionRegistry} from './extension-registry.js';

export class RuntimeLifecycleEngine {
  private readonly disposers: RuntimeDisposer[] = [];

  constructor(readonly extensions: RuntimeExtensionRegistry) {}

  async run(name: RuntimeLifecycleName, context: RuntimeExecutionContext) {
    for (const hook of this.extensions.lifecycle(name)) {
      const dispose = await hook.execute(context);
      if (dispose) this.disposers.push(dispose);
    }
  }

  async dispose() {
    const errors: unknown[] = [];
    for (const dispose of this.disposers.splice(0).reverse()) {
      try {
        await dispose();
      } catch (error) {
        errors.push(error);
      }
    }
    if (errors.length) throw new AggregateError(errors, 'Runtime 生命周期清理失败');
  }
}
