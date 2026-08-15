---
title: "EMIS Business Runtime Engine 架构"
description: "从 modern-monorepo 根目录同步的前端专题文档。"
---

<!-- 此文件由 scripts/sync-backend-docs.mjs 同步，请修改原始文档。 -->
# EMIS Business Runtime Engine 架构

## 1. 定位

EMIS Business Runtime Engine 是业务 Schema 的执行内核，不是表单生成器，也不负责拖拽设计器。应用、页面、布局和 Widget 都是 Schema 节点；Vue、React、Lit 只是 Renderer Adapter。

Runtime 只提供确定性的解析、调度、权限、数据、动作和生命周期编排。具体 UI、网络协议、表达式语言、工作流平台和 AI 厂商由插件提供，内核不依赖 Vue、Element Plus、TanStack Query、Camunda 或任何厂商 SDK。

核心约束：

1. Schema 是数据，不是可直接执行的代码。
2. 所有副作用必须经过 Action、Datasource 或 Workflow Engine。
3. 所有扩展必须在插件 manifest 中声明，安装失败必须回滚。
4. 前端权限决定展示和交互，后端仍是业务权限与数据权限的最终裁决者。
5. Runtime AST 不保存框架组件实例，只保存规范化节点和稳定 ID。
6. JavaScript 表达式默认不提供执行器；需要由可信插件在 Worker 或服务端沙箱中实现。

## 2. 目录结构

```text
packages/
  plugin-contract/
    src/
      index.ts                    # 现有应用插件契约，兼容入口
      runtime/
        common.ts                 # 执行上下文、状态访问器、诊断
        schema.ts                 # Application/Page/Layout/Widget 与 AST
        action.ts                 # Action Schema 与 Handler
        datasource.ts             # 数据源 Schema 与 Adapter
        expression.ts             # 表达式联合类型与 Evaluator
        permission.ts             # RBAC/ABAC/字段/数据权限
        scheduler.ts              # 任务 Lane 与调度器契约
        extensions.ts             # Renderer、Theme、Workflow、AI、插件 Registrar
        index.ts
  plugin-runtime/
    src/
      index.ts                    # 兼容 EmisPluginRegistry，并导出 Runtime
      runtime/
        schema-parser.ts          # 输入 Schema -> 规范化 Schema -> AST
        extension-registry.ts     # 扩展点注册、占用检查、按插件卸载
        plugin-manager.ts         # Runtime 插件安装、完整性检查、失败回滚
        scheduler.ts              # 协作式优先级调度
        renderer-engine.ts        # 框架 Renderer 解析
        expression-engine.ts
        action-engine.ts
        permission-engine.ts
        datasource-engine.ts
        lifecycle-engine.ts
        workflow-engine.ts
        theme-engine.ts
        ai-engine.ts
        runtime-kernel.ts         # 启动、挂载、提交、卸载状态机
        index.ts
plugins/
  <domain>/                      # 业务插件
  <runtime-provider>/            # REST、Vue Renderer、表达式等能力插件
apps/
  <host>/                        # 注入 Renderer、Reactive Adapter 和宿主服务
docs/
  runtime-engine/
    ARCHITECTURE.md
    SCHEMA-SPEC.md
```

依赖方向必须保持单向：

```text
apps -> plugins -> plugin-contract
apps -> plugin-runtime -> plugin-contract

plugin-contract -X-> plugin-runtime
plugin-runtime  -X-> Vue / React / Element Plus
domain plugin   -X-> apps
```

## 3. 模块依赖关系

```mermaid
flowchart TB
  Schema["Runtime Schema JSON"] --> Parser["Schema Parser"]
  Parser --> Normalized["Normalized Schema"]
  Normalized --> AST["Runtime AST"]
  AST --> Transform["Plugin Schema Transforms"]
  Transform --> Kernel["Runtime Kernel"]

  Kernel --> Scheduler["Cooperative Scheduler"]
  Kernel --> Lifecycle["Lifecycle Engine"]
  Kernel --> Renderer["Renderer Engine"]
  Kernel --> Reactive["Reactive Engine Adapter"]
  Kernel --> Action["Action Engine"]
  Kernel --> Expression["Expression Engine"]
  Kernel --> Permission["Permission Engine"]
  Kernel --> Datasource["Datasource Engine"]
  Kernel --> Workflow["Workflow Engine"]
  Kernel --> Theme["Theme Engine"]
  Kernel --> AI["AI Engine"]

  Registry["Runtime Extension Registry"] --> Renderer
  Registry --> Action
  Registry --> Expression
  Registry --> Permission
  Registry --> Datasource
  Registry --> Workflow
  Registry --> Theme
  Registry --> AI
  Registry --> Lifecycle
  Registry --> Transform

  Plugins["Runtime Plugins"] --> Registry
  Host["Vue / React / Lit Host"] --> Kernel
  Host --> Reactive
  Host --> Renderer
  Backend["Project APIs / IAM / Workflow"] --> Datasource
  Backend --> Permission
  Backend --> Workflow
```

内核之间的直接依赖固定如下：

| 消费方 | 依赖 | 原因 |
| --- | --- | --- |
| Action Engine | Expression Engine | 解析 `when` 和 Action 输入 |
| Datasource Engine | Expression + Permission | 解析参数，并在请求前进行权限门控 |
| Renderer Engine | Extension Registry | 按 `framework + widget.type` 解析 Renderer |
| Workflow/AI/Theme | Extension Registry | 解析外部 Provider |
| Runtime Kernel | 所有 Engine | 管理状态机和生命周期，不实现厂商能力 |

## 4. 类图

```mermaid
classDiagram
  class RuntimeKernel {
    +state RuntimeKernelState
    +boot(schema, context)
    +mount(context)
    +submit(actions, context)
    +unmount(context)
  }
  class RuntimeSchemaParser {
    +parse(input) RuntimeParseResult
    +parseOrThrow(input)
  }
  class RuntimeExtensionRegistry {
    +registrar(pluginId, manifest)
    +unregisterPlugin(pluginId)
    +widget(framework, type)
    +action(type)
    +datasource(kind)
    +expression(kind)
  }
  class RuntimePluginManager {
    +install(plugin, context)
    +uninstall(pluginId)
  }
  class RuntimeActionEngine {
    +execute(action, context)
    +executeMany(actions, context)
  }
  class RuntimeExpressionEngine {
    +evaluate(expression, context)
    +resolveRecord(values, context)
  }
  class RuntimePermissionEngine {
    +evaluate(requirement, context)
  }
  class RuntimeDatasourceEngine {
    +query(source, context)
    +mutate(source, context)
    +subscribe(source, context)
  }
  class RuntimeLifecycleEngine {
    +run(name, context)
    +dispose()
  }
  class RuntimeRendererEngine {
    +render(node, context)
  }
  class CooperativeRuntimeScheduler {
    +schedule(lane, task)
    +flush(lane)
    +dispose()
  }

  RuntimeKernel --> RuntimeSchemaParser
  RuntimeKernel --> RuntimeActionEngine
  RuntimeKernel --> RuntimeExpressionEngine
  RuntimeKernel --> RuntimePermissionEngine
  RuntimeKernel --> RuntimeDatasourceEngine
  RuntimeKernel --> RuntimeLifecycleEngine
  RuntimeKernel --> CooperativeRuntimeScheduler
  RuntimePluginManager --> RuntimeExtensionRegistry
  RuntimeActionEngine --> RuntimeExpressionEngine
  RuntimeActionEngine --> RuntimeExtensionRegistry
  RuntimeDatasourceEngine --> RuntimeExpressionEngine
  RuntimeDatasourceEngine --> RuntimePermissionEngine
  RuntimeRendererEngine --> RuntimeExtensionRegistry
```

## 5. Schema 组件关系

```mermaid
flowchart TD
  Application["Application"] --> PageA["Page"]
  Application --> PageB["Page"]
  Application --> GlobalData["Application Datasources"]
  Application --> GlobalActions["Application Actions"]
  Application --> Workflows["Workflows"]
  Application --> Theme["Theme"]
  Application --> AI["AI Policy"]

  PageA --> Layout["Layout Widget"]
  PageA --> PageState["Page State"]
  PageA --> PageData["Page Datasources"]
  Layout --> WidgetA["Widget"]
  Layout --> WidgetB["Widget"]
  WidgetA --> Child["children"]
  WidgetA --> Slot["named slots"]
  WidgetA --> Events["events -> actions"]
  WidgetA --> Permission["permission"]
  WidgetA --> Expressions["props/state/style expressions"]
```

每个规范化 Widget 都具有以下字段，不因 Widget 类型而改变：

```text
id type props state slots events actions permission expression style children
```

作者输入可以省略空字段；Parser 会在 AST 前补齐默认值。Renderer 和插件永远消费规范化 Widget，不处理缺省分支。

## 6. 生命周期

```mermaid
sequenceDiagram
  participant Host
  participant Kernel
  participant Lifecycle
  participant Parser
  participant Plugin
  participant Renderer

  Host->>Kernel: boot(schema, context)
  Kernel->>Lifecycle: before-parse
  Kernel->>Parser: parseOrThrow(schema)
  Parser-->>Kernel: normalized schema + AST
  Kernel->>Plugin: schema transforms
  Kernel->>Lifecycle: after-parse
  Kernel-->>Host: ready

  Host->>Kernel: mount(context)
  Kernel->>Lifecycle: before-mount
  Kernel->>Renderer: mount(AST)
  Renderer-->>Kernel: disposer
  Kernel->>Lifecycle: mounted
  Kernel-->>Host: mounted

  Host->>Kernel: submit(actions)
  Kernel->>Lifecycle: before-submit
  Kernel->>Kernel: permission/expression/action
  Kernel->>Lifecycle: after-submit

  Host->>Kernel: unmount(context)
  Kernel->>Lifecycle: before-unmount
  Kernel->>Renderer: disposer()
  Kernel->>Lifecycle: unmounted
  Kernel->>Lifecycle: reverse cleanup
  Kernel-->>Host: stopped
```

状态机：

```text
idle -> booting -> ready -> mounting -> mounted -> unmounting -> stopped
                  \                    /
                   -------- error -----
```

一个 Kernel 实例对应一次 Application 运行会话。进入 `stopped` 后应创建新实例，不复用已释放的 Scheduler 和生命周期资源。

## 7. Reactive Engine 与调度

Reactive Engine 是宿主适配器，不由内核模拟 Vue 响应式：

```ts
export type RuntimeReactiveEngine = {
  state<T extends object>(initial: T): T;
  computed<T>(read: () => T): {readonly value: T};
  watch(read: () => unknown, listener: (value: unknown, previous: unknown) => void): RuntimeDisposer;
  batch<T>(operation: () => T): T;
};
```

Vue Host 使用 `reactive/computed/watch` 实现，React Host 使用外部 Store 和 selector 实现。Schema 不感知具体框架。

Scheduler 使用四个 Lane：

| Lane | 用途 |
| --- | --- |
| `sync` | 权限撤销、关键状态一致性 |
| `interaction` | 输入、点击、焦点和视觉反馈 |
| `normal` | 数据回填、普通计算、局部渲染 |
| `idle` | 预取、低优先级 AI 建议、遥测汇总 |

AST 节点是可调度工作单元，但不是 React Fiber 的复制。Runtime 不维护第二棵虚拟 DOM；是否使用 VDOM 由 Renderer Adapter 决定。

## 8. 插件系统

插件有两层能力：

1. 现有 Application Plugin：声明组件、路由和权限模块，由 `EmisPluginRegistry` 管理。
2. Runtime Plugin：声明并安装 Widget、Action、Datasource、Expression、Permission、Theme、Workflow、AI、Transform 和 Lifecycle 扩展。

插件必须先声明再注册：

```ts
export const standardRuntimePlugin: EmisPluginDefinition = {
  manifest: {
    id: 'runtime-standard',
    version: '1.0.0',
    contractVersion: EMIS_PLUGIN_CONTRACT_VERSION,
    name: 'Runtime 标准能力',
    components: [],
    routes: [],
    runtime: {
      widgets: ['button', 'form', 'table'],
      actions: ['toast', 'navigate'],
      datasources: ['rest'],
      expressions: ['formula'],
      permissions: ['rbac']
    }
  },
  installRuntime(registrar) {
    registrar.widget(buttonRenderer);
    registrar.widget(formRenderer);
    registrar.widget(tableRenderer);
    registrar.action(toastHandler);
    registrar.action(navigateHandler);
    registrar.datasource(restAdapter);
    registrar.expression(formulaEvaluator);
    registrar.permission(rbacProvider);
  }
};
```

安装流程：

```mermaid
sequenceDiagram
  participant Host
  participant Manager as RuntimePluginManager
  participant Registry as ExtensionRegistry
  participant Plugin

  Host->>Manager: install(plugin, context)
  Manager->>Registry: registrar(pluginId, declarations)
  Manager->>Plugin: installRuntime(registrar)
  Plugin->>Registry: register declared extensions
  Manager->>Registry: assertPluginComplete
  alt 安装成功
    Manager-->>Host: installed
  else 未声明、冲突或缺失
    Manager->>Registry: unregisterPlugin(pluginId)
    Manager-->>Host: throw error
  end
```

同一个扩展键只有一个 Owner。覆盖行为必须通过新版本和显式迁移完成，禁止后注册插件静默替换已有实现。

## 9. 扩展点

| 扩展点 | Key | 典型实现 |
| --- | --- | --- |
| Widget Renderer | `framework:type` | `vue:form`、`lit:patient-card` |
| Action Handler | `action.type` | `open-dialog`、`print` |
| Datasource Adapter | `datasource.kind` | `rest`、`graphql`、`mqtt` |
| Expression Evaluator | `expression.kind` | `json-logic`、`formula` |
| Permission Provider | `policy.kind` | `rbac`、`abac`、`data` |
| Schema Transform | `transform.id` | 旧 Schema 升级、院区差异合并 |
| Lifecycle Hook | 生命周期名 | 审计、资源初始化、遥测 |
| Theme | `theme.id` | 医疗蓝、暗色、高对比度 |
| Workflow Provider | `workflow.engine` | Camunda、Node-RED、自研流程 |
| AI Provider | `ai.provider` | 服务端 Agent Gateway |

扩展只通过 `RuntimeExecutionContext` 使用宿主能力。禁止插件直接导入 `apps/*` 或读取宿主 Store 单例。

## 10. 接口定义

公共接口以代码为准：

- `packages/plugin-contract/src/runtime/schema.ts`
- `packages/plugin-contract/src/runtime/extensions.ts`
- `packages/plugin-contract/src/runtime/action.ts`
- `packages/plugin-contract/src/runtime/datasource.ts`
- `packages/plugin-contract/src/runtime/expression.ts`
- `packages/plugin-contract/src/runtime/permission.ts`

主要入口：

```ts
import {
  RuntimeKernel,
  RuntimePluginManager,
  RuntimeSchemaParser,
  defineRuntimeSchema,
  defineWidget
} from '@emis/plugin-runtime';
```

宿主启动顺序：

```ts
const pluginManager = new RuntimePluginManager();
await pluginManager.install(runtimeStandardPlugin, hostContext);
await pluginManager.install(domainPlugin, hostContext);

const kernel = new RuntimeKernel({
  extensions: pluginManager.extensions,
  reactive: vueReactiveAdapter,
  renderHost: vueRenderHost
});

await kernel.boot(schema, executionContext);
await kernel.mount(executionContext);
```

## 11. 安全边界

### 表达式

- `formula`、`json-logic` 和注册函数应优先于 JavaScript。
- JavaScript 只能使用 `sandbox: worker | server`，不能由 Renderer 使用 `eval`、`new Function` 或内联脚本执行。
- 表达式只能读取白名单上下文，不能直接访问 `window`、Cookie、Token、DOM 和网络。
- 每次执行必须有超时、取消、审计和输出大小限制。

### 数据源

- Schema 只能保存 `credentialRef`，不得保存 Token、数据库密码和 MQTT 密钥。
- REST/GraphQL/NestJS 必须经过宿主 HTTP Service，统一处理项目 ID、Bearer Token、错误和追踪 ID。
- LocalStorage/IndexedDB 只允许非敏感缓存，患者和认证数据不得持久化到浏览器数据库。
- WebSocket/MQTT/SSE 必须在 `unmount` 时注销订阅。

### 权限

- 未注册 Provider 默认拒绝，不能降级为允许。
- 页面、菜单、按钮和字段权限控制 UI；接口必须再次执行 RBAC/ABAC 和数据范围校验。
- 字段隐藏不等于数据脱敏，后端响应必须按字段权限裁剪。

### AI

- AI 只能调用 manifest 声明的 Tool。
- 写操作、打印、上传、导航到外部系统等动作必须通过 Action Engine 和确认策略。
- 患者数据在进入模型前按 `redactPaths` 脱敏，并记录审计 ID，不记录完整 Prompt。

## 12. 企业级最佳实践

1. Schema 采用不可变版本；发布新版本，不原地修改正在运行的版本。
2. ID 是持久化主键，显示标题变化不能修改 ID。
3. 每个插件维护独立语义版本和 Runtime 契约版本。
4. Schema 发布前执行静态检查、插件依赖检查、权限检查和快照渲染测试。
5. Action 保持小而确定，复杂业务交给 Workflow 或后端事务。
6. Widget 不直接请求接口，数据通过 Datasource 和 Action 注入。
7. Renderer 不做权限推断，只消费 Permission Decision。
8. Watch 必须声明依赖，禁止深度监听整棵 Application State。
9. 表格只保存列 Schema，不把整页业务逻辑塞入单个 Table Widget。
10. 遥测至少包含 `applicationId/pageId/widgetId/pluginId/schemaVersion/actionId/traceId`。
11. 插件卸载必须释放订阅、定时器、Worker、对象 URL 和事件监听。
12. 生产环境禁止加载未签名插件和未知 Schema 来源。

## 13. 分阶段落地

| 阶段 | 交付 |
| --- | --- |
| 1. Contract | 当前类型、Parser、AST、Registry、Kernel 和引擎门面 |
| 2. Vue Host | Vue Reactive Adapter、Vue Renderer Host、基础 Layout/Widget 插件 |
| 3. Standard Providers | REST、GraphQL、TanStack Query、JSON Logic、Formula、RBAC |
| 4. Designer | Figma 风格节点树、属性面板、Schema diff、预览沙箱 |
| 5. Workflow/AI | Camunda Adapter、Agent Gateway、审批与审计 |
| 6. Governance | 插件签名、Schema 发布、灰度、回滚、指标和兼容矩阵 |

当前仓库完成的是第 1 阶段。后续 Provider 应作为独立插件接入，不能继续向 Kernel 添加厂商分支。

