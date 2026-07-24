# EMIS 业务插件

`plugins/` 存放可被不同前端宿主和组件库调用的业务能力。插件核心不得依赖具体路由器、状态库或 UI 组件库。

## 包边界

- `@emis/plugin-contract`：manifest、权限、路由、宿主上下文、组件适配器和生命周期类型。
- `@emis/plugin-runtime`：注册、校验、启停、卸载和按框架解析组件。
- `@emis/plugin-<domain>`：业务 manifest、REST 客户端、Schema 和框架无关逻辑。
- 宿主适配器：将 manifest 中声明的组件键映射到 Vue、React、Web Components 等实际组件。

## 插件规则

1. 插件 ID 和组件键必须全局唯一。
2. manifest 路由只能引用本插件已声明的组件键。
3. 适配器必须完整实现 manifest 声明的组件，不能偷偷增加未声明组件。
4. API 地址、项目、Token、用户和基础服务通过宿主上下文传入。
5. 插件核心不能导入 `apps/*`、Vue、Element Plus、Pinia 或浏览器全局对象。
6. 缺少真实接口或外部契约时必须返回明确错误，不提供 mock 成功结果。

## 宿主注册

```ts
const registry = new EmisPluginRegistry<Component>();
registry.register(gradeformsPlugin);
registry.registerAdapter(createGradeformsComponentAdapter('vue', {
  'gradeforms-rating': RatingPage,
  'gradeforms-braden': BradenPage,
  'gradeforms-sys-assess': SysAssessPage
}));
```

其他组件库使用相同的三个组件键注册自己的适配器，业务 manifest、权限和 REST 客户端保持不变。

## Runtime 扩展

业务插件还可以通过 manifest 的 `runtime` 字段声明 Widget、Action、Datasource、Expression、Permission、Theme、Workflow、AI、Schema Transform 和 Lifecycle 扩展，并在 `installRuntime` 中完成安装。

Runtime 扩展必须满足：

1. 先在 manifest 声明，再通过 registrar 注册。
2. 声明的扩展必须全部安装，不能缺项。
3. 不能覆盖其他插件已经占用的扩展键。
4. 安装任一步失败时，该插件本次注册的所有扩展都会回滚。
5. 插件卸载时必须清理订阅、Worker、定时器和宿主事件。
6. JavaScript、网络、打印、上传和 AI 等副作用不能绕过对应 Engine。

Runtime 总体设计见 [`docs/runtime-engine/ARCHITECTURE.md`](../docs/runtime-engine/ARCHITECTURE.md)，Schema 规范见 [`docs/runtime-engine/SCHEMA-SPEC.md`](../docs/runtime-engine/SCHEMA-SPEC.md)。
