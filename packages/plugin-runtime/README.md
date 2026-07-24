# @emis/plugin-runtime

业务 Schema Runtime 的框架无关内核。它在现有应用插件注册表之上提供 Parser、AST、扩展注册表、优先级调度以及 Action、Expression、Permission、Datasource、Lifecycle、Workflow、Theme 和 AI 引擎。

## 使用

```ts
import {RuntimeKernel, RuntimePluginManager} from '@emis/plugin-runtime';

const plugins = new RuntimePluginManager();
await plugins.install(standardPlugin, hostContext);
await plugins.install(domainPlugin, hostContext);

const kernel = new RuntimeKernel({
  extensions: plugins.extensions,
  reactive: vueReactiveAdapter,
  renderHost: vueRenderHost
});

await kernel.boot(schema, executionContext);
await kernel.mount(executionContext);
```

Runtime 不包含默认 JavaScript 执行器、网络连接器或 UI 组件。它们必须通过已声明的可信插件安装。

完整设计见 [`docs/runtime-engine/ARCHITECTURE.md`](../../docs/runtime-engine/ARCHITECTURE.md)，Schema 规范见 [`docs/runtime-engine/SCHEMA-SPEC.md`](../../docs/runtime-engine/SCHEMA-SPEC.md)。
