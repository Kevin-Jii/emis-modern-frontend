import {
  EMIS_RUNTIME_SCHEMA_VERSION,
  type RuntimeApplicationSchema,
  type RuntimeAstNode,
  type RuntimeDiagnostic,
  type RuntimeDocumentAst,
  type RuntimeLayoutSchema,
  type RuntimePageSchema,
  type RuntimeParseResult,
  type RuntimeSchemaDocument,
  type RuntimeSchemaDocumentInput,
  type RuntimeWidgetSchema,
  type RuntimeWidgetSchemaInput
} from '@emis/plugin-contract';

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function asRecord(value: unknown) {
  return isRecord(value) ? value : {};
}

function asArray(value: unknown) {
  return Array.isArray(value) ? value : [];
}

export class RuntimeSchemaError extends Error {
  constructor(readonly diagnostics: readonly RuntimeDiagnostic[]) {
    super(diagnostics.map(item => `${item.path}: ${item.message}`).join('\n'));
    this.name = 'RuntimeSchemaError';
  }
}

export class RuntimeSchemaParser {
  parse(input: unknown): RuntimeParseResult {
    const diagnostics: RuntimeDiagnostic[] = [];
    if (!isRecord(input)) {
      return {diagnostics: [this.error('SCHEMA_OBJECT_REQUIRED', 'Schema 必须是对象', '$')]};
    }
    if (input.schemaVersion !== EMIS_RUNTIME_SCHEMA_VERSION) {
      diagnostics.push(this.error(
        'SCHEMA_VERSION_UNSUPPORTED',
        `Schema 版本必须是 ${EMIS_RUNTIME_SCHEMA_VERSION}`,
        '$.schemaVersion'
      ));
    }
    if (!isRecord(input.application)) {
      diagnostics.push(this.error('APPLICATION_REQUIRED', '缺少 application', '$.application'));
      return {diagnostics};
    }

    const ids = new Map<string, string>();
    const routes = new Map<string, string>();
    const application = this.normalizeApplication(input.application, diagnostics, ids, routes);
    if (diagnostics.some(item => item.severity === 'error')) return {diagnostics};

    const schema: RuntimeSchemaDocument = {
      schemaVersion: EMIS_RUNTIME_SCHEMA_VERSION,
      application
    };
    const ast = this.buildAst(schema);
    return {schema, ast, diagnostics};
  }

  parseOrThrow(input: unknown) {
    const result = this.parse(input);
    if (!result.ast || !result.schema) throw new RuntimeSchemaError(result.diagnostics);
    return {ast: result.ast, schema: result.schema, diagnostics: result.diagnostics};
  }

  private normalizeApplication(
    input: Record<string, unknown>,
    diagnostics: RuntimeDiagnostic[],
    ids: Map<string, string>,
    routes: Map<string, string>
  ): RuntimeApplicationSchema {
    const path = '$.application';
    if (input.type !== 'application') {
      diagnostics.push(this.error('APPLICATION_TYPE_INVALID', 'application.type 必须是 application', `${path}.type`));
    }
    const id = this.identifier(input.id, `${path}.id`, diagnostics, ids);
    const pages = asArray(input.pages).map((page, index) => this.normalizePage(
      asRecord(page), `${path}.pages[${index}]`, diagnostics, ids, routes
    ));
    if (!Array.isArray(input.pages)) diagnostics.push(this.error('PAGES_REQUIRED', 'pages 必须是数组', `${path}.pages`, id));
    return {
      id,
      type: 'application',
      version: this.string(input.version, `${path}.version`, diagnostics, id),
      name: this.string(input.name, `${path}.name`, diagnostics, id),
      pages,
      state: asRecord(input.state),
      datasources: asArray(input.datasources) as RuntimeApplicationSchema['datasources'],
      actions: asRecord(input.actions) as RuntimeApplicationSchema['actions'],
      permission: isRecord(input.permission) ? input.permission : null,
      lifecycle: asRecord(input.lifecycle),
      plugins: asArray(input.plugins) as RuntimeApplicationSchema['plugins'],
      ...(isRecord(input.theme) ? {theme: input.theme as RuntimeApplicationSchema['theme']} : {}),
      ...(Array.isArray(input.workflows) ? {workflows: input.workflows as RuntimeApplicationSchema['workflows']} : {}),
      ...(isRecord(input.ai) ? {ai: input.ai as RuntimeApplicationSchema['ai']} : {}),
      ...(isRecord(input.metadata) ? {metadata: input.metadata} : {})
    };
  }

  private normalizePage(
    input: Record<string, unknown>,
    path: string,
    diagnostics: RuntimeDiagnostic[],
    ids: Map<string, string>,
    routes: Map<string, string>
  ): RuntimePageSchema {
    const id = this.identifier(input.id, `${path}.id`, diagnostics, ids);
    if (input.type !== 'page') {
      diagnostics.push(this.error('PAGE_TYPE_INVALID', 'page.type 必须是 page', `${path}.type`, id));
    }
    const route = this.string(input.route, `${path}.route`, diagnostics, id);
    const existingRoute = routes.get(route);
    if (route && existingRoute) {
      diagnostics.push(this.error('ROUTE_DUPLICATE', `路由 ${route} 已由 ${existingRoute} 使用`, `${path}.route`, id));
    } else if (route) {
      routes.set(route, id);
    }
    if (!isRecord(input.layout)) diagnostics.push(this.error('LAYOUT_REQUIRED', '页面必须提供 layout', `${path}.layout`, id));
    const layout = this.normalizeWidget(asRecord(input.layout), `${path}.layout`, diagnostics, ids, true) as RuntimeLayoutSchema;
    layout.layout = isRecord(input.layout) && isRecord(input.layout.layout)
      ? input.layout.layout as RuntimeLayoutSchema['layout']
      : {kind: 'flow'};
    return {
      id,
      type: 'page',
      title: (input.title ?? '') as RuntimePageSchema['title'],
      route,
      layout,
      state: asRecord(input.state),
      datasources: asArray(input.datasources) as RuntimePageSchema['datasources'],
      actions: asRecord(input.actions) as RuntimePageSchema['actions'],
      permission: isRecord(input.permission) ? input.permission : null,
      lifecycle: asRecord(input.lifecycle),
      ...(isRecord(input.metadata) ? {metadata: input.metadata} : {})
    };
  }

  private normalizeWidget(
    input: Record<string, unknown>,
    path: string,
    diagnostics: RuntimeDiagnostic[],
    ids: Map<string, string>,
    layout = false
  ): RuntimeWidgetSchema {
    const id = this.identifier(input.id, `${path}.id`, diagnostics, ids);
    const type = this.string(input.type, `${path}.type`, diagnostics, id);
    const children = asArray(input.children).map((child, index) => this.normalizeWidget(
      asRecord(child), `${path}.children[${index}]`, diagnostics, ids
    ));
    const slots: Record<string, RuntimeWidgetSchema[]> = {};
    for (const [slot, values] of Object.entries(asRecord(input.slots))) {
      if (!Array.isArray(values)) {
        diagnostics.push(this.error('SLOT_ARRAY_REQUIRED', `插槽 ${slot} 必须是数组`, `${path}.slots.${slot}`, id));
        continue;
      }
      slots[slot] = values.map((child, index) => this.normalizeWidget(
        asRecord(child), `${path}.slots.${slot}[${index}]`, diagnostics, ids
      ));
    }
    if (layout && !isRecord(input.layout)) {
      diagnostics.push(this.error('LAYOUT_CONFIG_REQUIRED', 'Layout 节点必须提供 layout 配置', `${path}.layout`, id));
    }
    return {
      id,
      type,
      props: asRecord(input.props),
      state: asRecord(input.state),
      slots,
      events: asRecord(input.events) as RuntimeWidgetSchema['events'],
      actions: asRecord(input.actions) as RuntimeWidgetSchema['actions'],
      permission: isRecord(input.permission) ? input.permission : null,
      expression: asRecord(input.expression) as RuntimeWidgetSchema['expression'],
      style: asRecord(input.style),
      children
    };
  }

  private buildAst(schema: RuntimeSchemaDocument): RuntimeDocumentAst {
    const nodesById = new Map<string, RuntimeAstNode>();
    const buildWidget = (widget: RuntimeWidgetSchema, path: string, kind: 'layout' | 'widget'): RuntimeAstNode => {
      const slots = Object.fromEntries(Object.entries(widget.slots).map(([slot, values]) => [
        slot,
        values.map((child, index) => buildWidget(child, `${path}.slots.${slot}[${index}]`, 'widget'))
      ]));
      const node: RuntimeAstNode = {
        id: widget.id,
        kind,
        path,
        type: widget.type,
        source: widget,
        children: widget.children.map((child, index) => buildWidget(child, `${path}.children[${index}]`, 'widget')),
        slots
      };
      nodesById.set(node.id, node);
      return node;
    };
    const pages = schema.application.pages.map((page, index) => {
      const path = `$.application.pages[${index}]`;
      const layout = buildWidget(page.layout, `${path}.layout`, 'layout');
      const node: RuntimeAstNode = {
        id: page.id,
        kind: 'page',
        path,
        type: page.type,
        source: page,
        children: [layout],
        slots: {}
      };
      nodesById.set(node.id, node);
      return node;
    });
    const application: RuntimeAstNode = {
      id: schema.application.id,
      kind: 'application',
      path: '$.application',
      type: schema.application.type,
      source: schema.application,
      children: pages,
      slots: {}
    };
    nodesById.set(application.id, application);
    return {schemaVersion: schema.schemaVersion, application, pages, nodesById};
  }

  private identifier(
    value: unknown,
    path: string,
    diagnostics: RuntimeDiagnostic[],
    ids: Map<string, string>
  ) {
    const id = this.string(value, path, diagnostics);
    if (!id) return id;
    if (!/^[A-Za-z][A-Za-z0-9_.:-]*$/.test(id)) {
      diagnostics.push(this.error('ID_INVALID', 'ID 只能包含字母、数字、下划线、点、冒号和连字符', path, id));
    }
    const existing = ids.get(id);
    if (existing) diagnostics.push(this.error('ID_DUPLICATE', `ID ${id} 已在 ${existing} 使用`, path, id));
    else ids.set(id, path);
    return id;
  }

  private string(value: unknown, path: string, diagnostics: RuntimeDiagnostic[], nodeId?: string) {
    if (typeof value === 'string' && value.trim()) return value.trim();
    diagnostics.push(this.error('STRING_REQUIRED', '必须提供非空字符串', path, nodeId));
    return '';
  }

  private error(code: string, message: string, path: string, nodeId?: string): RuntimeDiagnostic {
    return {code, message, severity: 'error', path, ...(nodeId ? {nodeId} : {})};
  }
}

export function defineRuntimeSchema<T extends RuntimeSchemaDocumentInput>(schema: T) {
  return schema;
}

export function defineWidget<T extends RuntimeWidgetSchemaInput>(widget: T) {
  return widget;
}
