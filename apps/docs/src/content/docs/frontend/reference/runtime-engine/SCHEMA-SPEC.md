---
title: "EMIS Runtime Schema 1.0 规范"
description: "从 modern-monorepo 根目录同步的前端专题文档。"
---

<!-- 此文件由 scripts/sync-backend-docs.mjs 同步，请修改原始文档。 -->
# EMIS Runtime Schema 1.0 规范

## 1. 文档结构

Schema 根对象必须包含 `schemaVersion` 和 `application`：

```ts
type RuntimeSchemaDocument = {
  schemaVersion: '1.0.0';
  application: RuntimeApplicationSchema;
};
```

`schemaVersion` 描述 Schema 语法版本，`application.version` 描述业务应用版本，两者不能混用。

## 2. ID 规则

- Application、Page、Layout 和 Widget ID 在一个文档内全局唯一。
- ID 必须以字母开头，只能包含字母、数字、`_`、`.`、`:` 和 `-`。
- ID 一经发布不能因标题、顺序、布局变化而修改。
- Datasource、Action、Workflow ID 在各自作用域内唯一。
- 引用必须使用 ID，不能使用数组下标或显示标题。

## 3. Widget 标准结构

```ts
type RuntimeWidgetSchema = {
  id: string;
  type: string;
  props: Record<string, RuntimeBindable>;
  state: Record<string, RuntimeBindable>;
  slots: Record<string, RuntimeWidgetSchema[]>;
  events: Record<string, RuntimeEventBinding>;
  actions: Record<string, RuntimeActionSchema[]>;
  permission: RuntimePermissionRequirement | null;
  expression: Record<string, RuntimeExpression>;
  style: RuntimeStyleSchema;
  children: RuntimeWidgetSchema[];
};
```

Schema 作者可以省略空字段。Parser 在进入 AST 前统一补齐：

```json
{
  "id": "patient-name",
  "type": "text-input"
}
```

规范化结果：

```json
{
  "id": "patient-name",
  "type": "text-input",
  "props": {},
  "state": {},
  "slots": {},
  "events": {},
  "actions": {},
  "permission": null,
  "expression": {},
  "style": {},
  "children": []
}
```

字段语义：

| 字段 | 语义 |
| --- | --- |
| `id` | 节点身份、状态和事件追踪主键 |
| `type` | 插件声明的 Widget 类型，不是组件文件路径 |
| `props` | Renderer 输入，可使用表达式 |
| `state` | Widget 局部初始状态，不保存服务端权威数据 |
| `slots` | 命名内容区，适合 header/footer/cell/editor |
| `events` | 标准事件到 Action Pipeline 的绑定 |
| `actions` | Widget 可复用的命名 Action 集合 |
| `permission` | 渲染和交互前的权限要求 |
| `expression` | 节点命名计算值和 Watch 声明 |
| `style` | class、受控 CSS 属性、Theme Token 和响应式覆盖 |
| `children` | 默认内容树 |

## 4. 完整示例

```ts
import {defineRuntimeSchema, EMIS_RUNTIME_SCHEMA_VERSION} from '@emis/plugin-runtime';

export const patientDirectorySchema = defineRuntimeSchema({
  schemaVersion: EMIS_RUNTIME_SCHEMA_VERSION,
  application: {
    id: 'emis-patient-directory',
    type: 'application',
    version: '1.0.0',
    name: '患者目录',
    plugins: [
      {id: 'runtime-vue'},
      {id: 'runtime-standard'},
      {id: 'patient-domain', version: '^1.0.0'}
    ],
    state: {
      selectedPatientId: null,
      filters: {}
    },
    datasources: [{
      id: 'patients',
      kind: 'rest',
      operation: 'GET',
      endpoint: {
        kind: 'formula',
        formula: '`/api/v1/projects/${projectId}/patients`'
      },
      params: {
        keyword: {kind: 'formula', formula: 'state.filters.keyword'},
        pageNum: {kind: 'formula', formula: 'state.filters.pageNum ?? 1'}
      },
      credentialRef: 'project-session',
      cache: {strategy: 'query', key: 'patients', staleTimeMs: 30000},
      retry: {attempts: 2, backoffMs: 300},
      permission: {
        all: [{
          id: 'patient-query',
          kind: 'rbac',
          resource: 'PATIENT',
          action: 'query'
        }]
      }
    }],
    actions: {
      refreshPatients: [{type: 'refresh-table', input: {target: 'patient-table'}}]
    },
    permission: null,
    lifecycle: {},
    pages: [{
      id: 'patient-list-page',
      type: 'page',
      title: '患者列表',
      route: '/patients',
      state: {},
      datasources: [],
      actions: {},
      permission: {
        all: [{
          id: 'patient-page-view',
          kind: 'page',
          resource: 'patient-list-page',
          action: 'view'
        }]
      },
      lifecycle: {},
      layout: {
        id: 'patient-page-layout',
        type: 'grid-layout',
        layout: {kind: 'grid', columns: 12, gap: 12},
        props: {},
        state: {},
        slots: {},
        events: {},
        actions: {},
        permission: null,
        expression: {},
        style: {tokens: {surface: 'page'}},
        children: [{
          id: 'patient-filter-form',
          type: 'form',
          props: {
            modelPath: 'application.filters',
            layout: 'inline'
          },
          state: {},
          slots: {
            actions: [{
              id: 'query-button',
              type: 'button',
              props: {label: '查询', variant: 'primary'},
              state: {},
              slots: {},
              events: {
                click: {
                  actions: [{type: 'refresh-table', input: {target: 'patient-table'}}]
                }
              },
              actions: {},
              permission: {
                all: [{
                  id: 'patient-query-button',
                  kind: 'button',
                  resource: 'PATIENT',
                  action: 'query'
                }]
              },
              expression: {},
              style: {},
              children: []
            }]
          },
          events: {
            'before-submit': {
              actions: [{type: 'emit-event', input: {name: 'patient-query-started'}}]
            },
            'after-submit': {
              actions: [{type: 'toast', input: {message: '查询完成', level: 'success'}}]
            }
          },
          actions: {},
          permission: null,
          expression: {},
          style: {},
          children: [{
            id: 'keyword-field',
            type: 'text-input',
            props: {
              label: '姓名或就诊卡号',
              modelPath: 'application.filters.keyword',
              clearable: true
            },
            state: {},
            slots: {},
            events: {},
            actions: {},
            permission: {
              all: [{
                id: 'patient-keyword-field',
                kind: 'field',
                resource: 'PATIENT.keyword',
                action: 'read'
              }]
            },
            expression: {},
            style: {},
            children: []
          }]
        }, {
          id: 'patient-table',
          type: 'data-table',
          props: {
            datasource: 'patients',
            rowKey: 'emgSeq',
            columns: [
              {key: 'name', title: '姓名'},
              {key: 'sex', title: '性别'},
              {key: 'triageLevel', title: '分级'}
            ]
          },
          state: {},
          slots: {},
          events: {
            change: {
              actions: [{
                type: 'emit-event',
                input: {name: 'patient-selection-changed'}
              }]
            }
          },
          actions: {},
          permission: null,
          expression: {
            visibleColumns: {
              kind: 'computed',
              dependencies: ['permission.fields'],
              expression: {kind: 'formula', formula: 'allowedColumns(props.columns)'}
            }
          },
          style: {css: {minHeight: 0}},
          children: []
        }]
      }
    }],
    theme: {
      id: 'emis-medical',
      tokens: {primary: '#1769aa', danger: '#c9362b', radius: 4},
      modes: {
        dark: {surface: '#17191d', text: '#f5f7fa'}
      }
    },
    workflows: [],
    ai: {
      enabled: false,
      provider: 'emis-agent-gateway',
      policy: {
        requireConfirmation: ['call-api', 'print', 'navigate'],
        redactPaths: ['patient.idCard', 'patient.phone'],
        audit: true
      }
    }
  }
});
```

## 5. 事件规范

标准事件：

```text
click
change
input
focus
blur
mount
unmount
before-submit
after-submit
```

插件可以声明命名空间事件，例如 `patient:selected`。自定义事件必须使用 `<domain>:<event>`，不能伪装成标准 DOM 事件。

```ts
type RuntimeEventBinding = {
  actions: RuntimeActionSchema[];
  when?: RuntimeExpression;
  debounceMs?: number;
  throttleMs?: number;
  preventDefault?: boolean;
  stopPropagation?: boolean;
};
```

`input` 用于高频原始输入，`change` 用于业务值提交。搜索框应对 `input` 使用 debounce，不能为每次按键创建网络请求。

## 6. Action 规范

内置 Action 名称：

```text
open-dialog
open-drawer
navigate
call-api
toast
refresh-table
refresh-form
download
upload
print
clipboard
emit-event
```

Action 名称只是稳定协议，具体副作用由插件 Handler 实现。

```json
{
  "id": "save-record",
  "type": "call-api",
  "when": {"kind": "formula", "formula": "state.form.valid"},
  "input": {
    "datasource": "save-patient",
    "payload": {"kind": "formula", "formula": "state.form.value"}
  },
  "timeoutMs": 10000,
  "errorPolicy": "rollback",
  "onSuccess": [
    {"type": "toast", "input": {"message": "保存成功"}},
    {"type": "refresh-table", "input": {"target": "patient-table"}}
  ],
  "onError": [
    {"type": "toast", "input": {"message": "保存失败", "level": "error"}}
  ]
}
```

Action Pipeline 默认串行执行。并行操作应由 Workflow 的 parallel 节点表达，避免 UI Action 产生不可控竞态。

## 7. Expression 规范

| kind | 用途 | 生产要求 |
| --- | --- | --- |
| `formula` | 路径读取、算术、格式化 | 使用无副作用解析器 |
| `json-logic` | 可持久化条件规则 | 限制操作符白名单 |
| `function` | 调用注册函数 | 只能按名称调用白名单函数 |
| `condition` | if/then/else | 内核直接支持 |
| `rule` | all/any 规则组合 | 内核直接支持 |
| `computed` | 缓存计算值 | 必须声明依赖 |
| `watch` | 依赖变化触发 Action | 必须声明依赖和 actionIds |
| `javascript` | 复杂可信逻辑 | 仅 Worker/服务端沙箱 |

表达式上下文建议固定为：

```text
state       Application/Page/Widget 状态
props       当前 Widget props
event       当前事件 payload
user        脱敏后的用户上下文
projectId   当前项目
environment 白名单环境变量
permission  权限决策
datasource  已加载的数据快照
```

不得暴露 `window`、`document`、`localStorage`、Cookie、Token、原始 HTTP Client。

## 8. Permission 规范

```json
{
  "all": [
    {
      "id": "edit-record",
      "kind": "rbac",
      "resource": "NURSING_RECORD",
      "action": "update"
    },
    {
      "id": "same-department",
      "kind": "abac",
      "resource": "NURSING_RECORD",
      "action": "update",
      "attributes": {"departmentPath": "state.patient.departmentId"}
    }
  ]
}
```

组合语义：

- `all`：全部允许。
- `any`：至少一个允许；空数组不参与判断。
- `not`：全部策略都不得允许。
- 同时存在时：`all && any && not`。
- Provider 缺失时默认拒绝。
- 字段决策按 `hidden > readonly > editable` 合并。

数据权限结果只能作为前端查询参数的提示，服务端必须重新计算数据范围。

## 9. Datasource 规范

支持的协议键：

```text
rest graphql nestjs websocket mqtt sse local-storage indexed-db
```

协议键不表示内核自带实现。Provider 插件负责连接、序列化、鉴权、重连和资源释放。

统一字段：

```ts
type RuntimeDatasourceSchema = {
  id: string;
  kind: string;
  operation?: string;
  endpoint?: RuntimeBindable<string>;
  params?: Record<string, RuntimeBindable>;
  headers?: Record<string, RuntimeBindable<string>>;
  body?: RuntimeBindable;
  config?: Record<string, unknown>;
  credentialRef?: string;
  cache?: {strategy: 'none' | 'memory' | 'query'; key?: string; staleTimeMs?: number};
  retry?: {attempts: number; backoffMs?: number};
  permission?: RuntimePermissionRequirement;
};
```

`credentialRef` 由宿主解析，Schema 存储中不能出现真实凭证。

## 10. Layout 与 Style

标准 Layout kind：

```text
flow grid flex absolute tabs split
```

业务页面优先使用 `grid/flex/flow`。`absolute` 只适用于打印设计器、画布和 Figma 式编辑面板，普通业务页面禁止使用绝对定位拼接。

Style 只能包含 Renderer 白名单 CSS 属性。以下内容必须拒绝：

```text
url()
@import
expression()
behavior
-moz-binding
任意 HTML/JS 字符串
```

Theme Token 优先于直接颜色值，院区差异通过 Theme 或 Schema Transform 处理。

## 11. Workflow 规范

Workflow 是有状态长流程，Action 是单次 UI 命令，两者不能混用。

```json
{
  "id": "document-signing",
  "version": "1.0.0",
  "engine": "camunda",
  "nodes": [
    {"id": "start", "type": "start"},
    {"id": "submit", "type": "action", "action": {"type": "call-api"}},
    {"id": "approve", "type": "human-task"},
    {"id": "end", "type": "end"}
  ],
  "edges": [
    {"id": "e1", "from": "start", "to": "submit"},
    {"id": "e2", "from": "submit", "to": "approve"},
    {"id": "e3", "from": "approve", "to": "end"}
  ]
}
```

流程实例、补偿、人工任务、超时和审计由 Workflow Provider 与后端引擎负责，浏览器不能作为流程状态唯一存储。

## 12. 版本和迁移

1. `schemaVersion` 只在语法不兼容时升级。
2. `application.version` 每次发布递增。
3. Plugin manifest 声明自身 `version` 和 `contractVersion`。
4. 旧 Schema 通过有序 `RuntimeSchemaTransform` 升级。
5. Transform 必须纯函数、可重复执行，并有输入输出快照测试。
6. 生产运行记录必须保存原始 Schema 版本、转换链和最终 AST hash。

## 13. 发布前检查

- Schema 可通过 Parser，且没有 error 诊断。
- 所有 Widget、Action、Datasource、Expression、Permission Provider 都已安装。
- 所有 ID 唯一，所有引用存在。
- 无凭证、患者敏感数据和组件源码进入 Schema。
- 权限 Provider 缺失时测试为拒绝。
- Action 超时、失败、回滚和重复点击经过测试。
- Streaming 数据源在卸载后无连接和监听残留。
- JavaScript 表达式只在配置的沙箱运行。
- Schema diff 已审阅，旧版本可回滚。
- Vue Renderer 和至少一个无 UI Parser 测试通过。

