---
title: 共享包与插件
description: EMIS 前端共享包、动态表单组件库与插件契约。
---

## 共享包

| 包 | 说明 |
| --- | --- |
| `@emis/shared-store` | 共享状态，含 auth store（token/projectId 持久化到 sessionStorage） |
| `@emis/dynamic-form-vue` | 动态表单组件库（设计器与渲染），配套后端 forms 服务 8900 |
| `@emis/ui-vue` / `@emis/ui-wc` | UI 组件（Vue 与 Web Components） |
| `@emis/plugin-contract` / `@emis/plugin-runtime` | 插件契约与运行时 |
| `@emis/runtime-contract` | 运行时契约 |
| `@emis/plugin-gradeforms` | 评分表单插件 |

共享包入口指向 dist，应用构建前须先构建共享包（turbo `dependsOn: ^build` 自动处理）。

## 动态表单组件库

动态表单是平台共享能力：后端独立服务 forms（8900，库 `emis_forms`），前端组件库 `packages/dynamic-form-vue` 供各项目调用，后续面向第三方医院私有化交付（离线授权、核心逻辑服务端化；前端 JS 无真加密，不承诺不可破解）。

## 插件

业务扩展走 plugin-contract 定义的契约接入 plugin-runtime，插件包独立构建（如 gradeforms），不直接耦合应用内部实现。
