---
title: 共享包与插件
description: 公共 UI、状态、运行时契约和业务插件的依赖边界。
---

## 共享包

| Package | 责任 |
| --- | --- |
| `@emis/ui-wc` | 基于 Lit 的 Web Components，保存跨框架公共行为和样式 |
| `@emis/ui-vue` | Web Components 的 Vue 3 适配器及通用 Vue 组件 |
| `@emis/shared-store` | 身份、项目上下文及跨框架状态适配 |
| `@emis/runtime-contract` | 医生工作站等业务应用的稳定路由和接口契约 |
| `@emis/dynamic-form-vue` | 动态表单设计、预览、记录与仓储适配器 |
| `@emis/plugin-contract` | 插件 manifest、权限、路由、组件和生命周期类型 |
| `@emis/plugin-runtime` | 插件注册、校验、启停、卸载和扩展调度 |
| `@emis/config` | 共享 TypeScript 配置 |

## 插件模型

业务插件位于 `plugins/<domain>`，由 manifest 声明路由、权限、组件键和 Runtime 扩展。插件核心不能导入 Vue、Element Plus、Pinia、具体应用源码或浏览器全局状态。

`@emis/plugin-gradeforms` 是当前标准业务插件示例。它提供框架无关 REST 客户端和三个组件键，由 Vue 宿主注册实际适配器；其他框架可以复用同一 manifest 和客户端。

## 依赖方向

```text
apps -> packages
apps -> plugins -> plugin-contract
apps -> plugin-runtime -> plugin-contract

plugin-contract -X-> plugin-runtime
plugin-runtime  -X-> Vue / React / Element Plus
domain plugin   -X-> apps
```

`-X->` 表示禁止的依赖。引入新的共享抽象前，应先确认它消除了真实重复并且已有两个以上稳定消费者。

## UI 事实来源

跨框架行为优先实现在 `ui-wc`，Vue 适配器只做属性绑定、事件转发和 `defineExpose` 方法映射。包含 API、路由、状态库或打印宿主编排的页面级组件留在业务应用，不下沉到公共层。
