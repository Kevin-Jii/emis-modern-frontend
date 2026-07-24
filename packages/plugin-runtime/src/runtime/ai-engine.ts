import type {RuntimeAiSchema, RuntimeExecutionContext, RuntimeRecord} from '@emis/plugin-contract';
import {RuntimeExtensionRegistry} from './extension-registry.js';

export class RuntimeAiEngine {
  constructor(readonly extensions: RuntimeExtensionRegistry) {}

  invoke(schema: RuntimeAiSchema, input: RuntimeRecord, context: RuntimeExecutionContext) {
    if (!schema.enabled) throw new Error('当前 Schema 未启用 AI');
    const provider = this.extensions.ai(schema.provider);
    if (!provider) throw new Error(`未注册 AI provider ${schema.provider}`);
    return provider.invoke({...input, model: schema.model, policy: schema.policy}, context);
  }
}
