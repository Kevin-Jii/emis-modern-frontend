import type {
  RuntimeActionResult,
  RuntimeActionSchema,
  RuntimeExecutionContext
} from '@emis/plugin-contract';
import {RuntimeExpressionEngine} from './expression-engine.js';
import {RuntimeExtensionRegistry} from './extension-registry.js';

export class RuntimeActionEngine {
  constructor(
    readonly extensions: RuntimeExtensionRegistry,
    readonly expressions: RuntimeExpressionEngine
  ) {}

  async execute(action: RuntimeActionSchema, context: RuntimeExecutionContext): Promise<RuntimeActionResult> {
    const startedAt = Date.now();
    if (action.when && !await this.expressions.evaluate<boolean>(action.when, context)) {
      return {status: 'skipped', action, durationMs: Date.now() - startedAt};
    }
    const handler = this.extensions.action(action.type);
    if (!handler) throw new Error(`未注册 Action handler ${action.type}`);
    const resolvedAction: RuntimeActionSchema = {
      ...action,
      ...(action.input ? {input: await this.expressions.resolveRecord(action.input, context)} : {})
    };

    try {
      const operation = Promise.resolve(handler.execute(resolvedAction, context));
      const data = action.timeoutMs
        ? await this.withTimeout(operation, action.timeoutMs, action.type)
        : await operation;
      const result: RuntimeActionResult = {
        status: 'success',
        action: resolvedAction,
        data,
        durationMs: Date.now() - startedAt
      };
      if (action.onSuccess?.length) await this.executeMany(action.onSuccess, context);
      return result;
    } catch (error) {
      const result: RuntimeActionResult = {
        status: 'failed',
        action: resolvedAction,
        error,
        durationMs: Date.now() - startedAt
      };
      if (action.errorPolicy === 'rollback') await handler.rollback?.(resolvedAction, result, context);
      if (action.onError?.length) await this.executeMany(action.onError, context);
      if (action.errorPolicy !== 'continue') throw error;
      return result;
    }
  }

  async executeMany(actions: readonly RuntimeActionSchema[], context: RuntimeExecutionContext) {
    const results: RuntimeActionResult[] = [];
    for (const action of actions) results.push(await this.execute(action, context));
    return results;
  }

  private async withTimeout<T>(operation: Promise<T>, timeoutMs: number, actionType: string) {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const rejected = new Promise<never>((_, reject) => {
      timeout = setTimeout(() => reject(new Error(`Action ${actionType} 执行超过 ${timeoutMs}ms`)), timeoutMs);
    });
    try {
      return await Promise.race([operation, rejected]);
    } finally {
      if (timeout) clearTimeout(timeout);
    }
  }
}
