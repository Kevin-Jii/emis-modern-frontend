---
title: 前端开发约定
description: EMIS 前端构建、页面拆分与代码约定。
---

## 构建

pnpm 9.5 + turbo，Node >= 20.19。共享包入口指向 dist，构建应用必须先构建共享包，统一走 turbo：

```bash
pnpm install
pnpm exec turbo run build --filter=@emis/emergency-suite...
pnpm exec turbo run build --filter=./apps/doctor-remote... --filter=./apps/first-aid-web...
```

直接 `pnpm --filter <app> build` 会因共享包未构建报入口解析失败。

## 页面拆分约定

巨型页面按 composables 拆分，模板与样式保持不变：

- 页面 `.vue` 只做装配、解构与模板，目标 800 行内。
- 逻辑按功能域拆 `composables/use*.ts`，共享类型/常量/纯函数放 `composables/*-shared.ts` 且全部 `export`。
- composable 自有状态，外部依赖经 Deps 对象注入，循环依赖用 hooks holder 回调解开。
- 已拆页面包括文书平台（3504→627 行）、应用中心配置、时间轴维护、医生开单、留观室、急救协同、通知维护、患者工作台、医生工作站、护士排班、班次维护、牙周图表等。

## 响应处理

后端 JSON 统一带 `requestId` 与毫秒 `timestamp`；报错反馈时附 requestId 可直接定位服务端日志。

## 文档站

`apps/docs` 为 Astro Starlight，dev/build 前自动同步后端仓库 `docs/` 到 `backend/reference`。手写页面在 `src/content/docs/`，同步生成的 reference 不要手改。
