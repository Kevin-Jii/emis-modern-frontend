---
title: 文档维护
description: Starlight 内容、后端同步、OpenAPI 更新和构建验证方式。
---

## 内容所有权

| 内容 | 事实来源 | 本站位置 |
| --- | --- | --- |
| 工程导读与前端说明 | `apps/docs/src/content/docs` | 手工维护 |
| 前端专题文档 | `modern-monorepo/docs` | `frontend/reference` 生成快照 |
| 后端专题文档 | `emis-Unified-go/docs/*.md` | `backend/reference` 生成快照 |
| API 参考 | `emis-Unified-go/docs/openapi.yaml` | `api/reference` 构建生成 |
| 图标 | `emis-Unified-go/frontend/static/favicon-192.png` | 启动前同步 |

不要直接修改带有“由脚本同步”注释的文件；下次启动会覆盖这些改动。

## 同步

文档的 `dev` 和 `build` 脚本会自动执行同步。也可以手动运行：

```bash
pnpm --filter @emis/docs sync:backend
```

默认后端位置是前端仓库的相邻目录 `../emis-Unified-go`。通过 `EMIS_BACKEND_ROOT` 可覆盖。

同步脚本执行以下操作：

1. 为原始 Markdown 补充 Starlight frontmatter，并修正文档间链接。
2. 复制后端文档图片到 `public/backend-assets`。
3. 更新 `specs/emis-openapi.yaml` 快照。
4. 从后端提供的 `favicon-192.png` 更新站点图标。

## 新增页面

手工页面放在 `apps/docs/src/content/docs`，至少包含：

```yaml
---
title: 页面标题
description: 页面在搜索结果中的简短说明。
---
```

然后在 `astro.config.mjs` 中加入明确导航，或放入已经使用 `autogenerate` 的目录。

## 验证

```bash
pnpm --filter @emis/docs typecheck
pnpm --filter @emis/docs build
```

OpenAPI 解析错误会使构建失败，从而在接口定义损坏时尽早暴露问题。更新 API 后应同时检查生成页面、后端 `docs/openapi_test.go` 和实际处理器行为。
