import type {RuntimeExecutionContext, RuntimeWorkflowSchema} from '@emis/plugin-contract';
import {RuntimeExtensionRegistry} from './extension-registry.js';

export class RuntimeWorkflowEngine {
  constructor(readonly extensions: RuntimeExtensionRegistry) {}

  start(workflow: RuntimeWorkflowSchema, context: RuntimeExecutionContext) {
    const engine = workflow.engine || 'default';
    const provider = this.extensions.workflow(engine);
    if (!provider) throw new Error(`未注册 Workflow provider ${engine}`);
    return provider.start(workflow, context);
  }

  resume(engine: string, instanceId: string, input: unknown, context: RuntimeExecutionContext) {
    const provider = this.extensions.workflow(engine);
    if (!provider?.resume) throw new Error(`Workflow provider ${engine} 不支持恢复实例`);
    return provider.resume(instanceId, input, context);
  }

  cancel(engine: string, instanceId: string, context: RuntimeExecutionContext) {
    const provider = this.extensions.workflow(engine);
    if (!provider?.cancel) throw new Error(`Workflow provider ${engine} 不支持取消实例`);
    return provider.cancel(instanceId, context);
  }
}
