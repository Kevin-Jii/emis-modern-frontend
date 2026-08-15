---
title: 前端开发约定
description: workspace 命令、代码边界、认证上下文和提交前验证。
---

## 常用命令

```bash
pnpm dev
pnpm build
pnpm typecheck
pnpm lint
```

使用 workspace 过滤器缩小范围：

```bash
pnpm --filter @emis/emergency-suite dev
pnpm --filter @emis/ui-vue typecheck
pnpm --filter @emis/plugin-runtime test
```

## 认证和项目上下文

业务应用从入口参数接收 `access_token`、`project_id` 和兼容系统参数，保存当前会话后从地址栏移除 Token。用户信息来自 `GET /api/v1/auth/me`，项目列表来自 `GET /api/v1/projects`。

不要在本地生成角色、权限或临床业务数据来掩盖接口缺失。接口尚未实现时，应显示明确的不可用状态，并在 OpenAPI 和专题契约中记录边界。

## 页面和院区差异

同一业务能力只保留一个逻辑页面。标题、字段显隐、布局、字典和默认值进入配置或 Schema；接口参数和校验差异进入 Adapter/Strategy；只有流程实质不同才建立独立页面。

禁止继续创建 `index-yw.vue`、`index-yh.vue`、`index-xh.vue` 这类按院区复制的公共页面入口。

## 提交前检查

前端改动至少执行受影响 workspace 的类型检查和构建。涉及共享包、跨应用契约或根任务图时，执行根级：

```bash
pnpm typecheck
pnpm build
```

涉及插件或带测试的应用时，再运行对应 `test` 脚本。共享运行时的完整设计从[Runtime Engine 架构](/frontend/reference/runtime-engine/architecture/)开始查阅。
