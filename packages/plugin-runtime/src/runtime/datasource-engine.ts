import type {
  RuntimeDatasourceRequest,
  RuntimeDatasourceSchema,
  RuntimeExecutionContext,
  RuntimeRecord
} from '@emis/plugin-contract';
import {RuntimeExpressionEngine} from './expression-engine.js';
import {RuntimeExtensionRegistry} from './extension-registry.js';
import {RuntimePermissionEngine} from './permission-engine.js';

export class RuntimeDatasourceEngine {
  constructor(
    readonly extensions: RuntimeExtensionRegistry,
    readonly expressions: RuntimeExpressionEngine,
    readonly permissions: RuntimePermissionEngine
  ) {}

  query(source: RuntimeDatasourceSchema, context: RuntimeExecutionContext, input?: RuntimeRecord) {
    return this.execute('query', source, context, input);
  }

  mutate(source: RuntimeDatasourceSchema, context: RuntimeExecutionContext, input?: RuntimeRecord) {
    return this.execute('mutate', source, context, input);
  }

  async subscribe(
    source: RuntimeDatasourceSchema,
    context: RuntimeExecutionContext,
    observer: (value: unknown) => void,
    input?: RuntimeRecord
  ) {
    await this.assertPermission(source, context);
    const adapter = this.extensions.datasource(source.kind);
    if (!adapter?.subscribe) throw new Error(`数据源 ${source.kind} 不支持订阅`);
    const request = await this.resolveRequest(source, context, input);
    return adapter.subscribe(request, context, observer);
  }

  private async execute(
    mode: 'query' | 'mutate',
    source: RuntimeDatasourceSchema,
    context: RuntimeExecutionContext,
    input?: RuntimeRecord
  ) {
    await this.assertPermission(source, context);
    const adapter = this.extensions.datasource(source.kind);
    if (!adapter) throw new Error(`未注册 Datasource adapter ${source.kind}`);
    if (mode === 'mutate' && !adapter.mutate) throw new Error(`数据源 ${source.kind} 不支持写操作`);
    const request = await this.resolveRequest(source, context, input);
    const operation = () => mode === 'query'
      ? adapter.query(request, context)
      : adapter.mutate!(request, context);
    return this.retry(operation, source.retry?.attempts || 1, source.retry?.backoffMs || 0);
  }

  private async resolveRequest(
    source: RuntimeDatasourceSchema,
    context: RuntimeExecutionContext,
    input?: RuntimeRecord
  ): Promise<RuntimeDatasourceRequest> {
    const resolved: RuntimeDatasourceSchema = {
      ...source,
      ...(source.endpoint ? {endpoint: await this.expressions.evaluate(source.endpoint, context)} : {}),
      ...(source.params ? {params: await this.expressions.resolveRecord(source.params, context)} : {}),
      ...(source.headers ? {headers: await this.expressions.resolveRecord(source.headers, context) as Record<string, string>} : {}),
      ...(source.body ? {body: await this.expressions.evaluate(source.body, context)} : {})
    };
    return {source: resolved, ...(input ? {input} : {})};
  }

  private async assertPermission(source: RuntimeDatasourceSchema, context: RuntimeExecutionContext) {
    const decision = await this.permissions.evaluate(source.permission, context);
    if (!decision.allowed) throw new Error(`没有访问数据源 ${source.id} 的权限`);
  }

  private async retry<T>(operation: () => Promise<T> | T, attempts: number, backoffMs: number): Promise<T> {
    let lastError: unknown;
    for (let attempt = 1; attempt <= Math.max(1, attempts); attempt += 1) {
      try {
        return await operation();
      } catch (error) {
        lastError = error;
        if (attempt < attempts && backoffMs > 0) {
          await new Promise(resolve => setTimeout(resolve, backoffMs * attempt));
        }
      }
    }
    throw lastError;
  }
}
