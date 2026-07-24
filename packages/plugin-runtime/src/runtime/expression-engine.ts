import type {
  RuntimeBindable,
  RuntimeExecutionContext,
  RuntimeExpression,
  RuntimeRecord
} from '@emis/plugin-contract';
import {RuntimeExtensionRegistry} from './extension-registry.js';

export function isRuntimeExpression(value: unknown): value is RuntimeExpression {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value) && typeof (value as {kind?: unknown}).kind === 'string');
}

export class RuntimeExpressionEngine {
  constructor(readonly extensions: RuntimeExtensionRegistry) {}

  async evaluate<T = unknown>(value: RuntimeBindable<T>, context: RuntimeExecutionContext): Promise<T> {
    if (!isRuntimeExpression(value)) return value as T;
    try {
      return await this.evaluateExpression(value, context) as T;
    } catch (error) {
      if ('fallback' in value) return value.fallback as T;
      throw error;
    }
  }

  async resolveRecord(
    values: Readonly<Record<string, RuntimeBindable>>,
    context: RuntimeExecutionContext
  ): Promise<RuntimeRecord> {
    const entries = await Promise.all(Object.entries(values).map(async ([key, value]) => [
      key,
      await this.evaluate(value, context)
    ] as const));
    return Object.fromEntries(entries);
  }

  private async evaluateExpression(expression: RuntimeExpression, context: RuntimeExecutionContext): Promise<unknown> {
    if (expression.kind === 'condition') {
      const matched = Boolean(await this.evaluate(expression.if, context));
      return this.evaluate(matched ? expression.then : expression.else, context);
    }
    if (expression.kind === 'rule') {
      const results = await Promise.all(expression.rules.map(rule => this.evaluate(rule, context)));
      return expression.mode === 'any' ? results.some(Boolean) : results.every(Boolean);
    }
    if (expression.kind === 'computed' || expression.kind === 'watch') {
      return this.evaluate(expression.expression, context);
    }
    const evaluator = this.extensions.expression(expression.kind);
    if (!evaluator) throw new Error(`未注册表达式执行器 ${expression.kind}`);
    return evaluator.evaluate(expression, context);
  }
}
