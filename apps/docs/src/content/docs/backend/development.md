---
title: 后端开发与部署
description: EMIS 后端本地开发、迁移与生产部署流程。
---

## 本地开发

```bash
./start-local.sh backend   # 五服务一键启动
make run-platform          # 或分别启动
make run-forms
```

改代码后验证：

```bash
gofmt -w internal cmd
go vet ./...
go test ./...
```

## 数据库迁移

goose 管理，迁移目录按库分：

| 库 | 迁移目录 |
| --- | --- |
| `emis_auth` | `migrations/` |
| `emis_emergency` | `migrations/emergency/` |
| `emis_firstaid` | `migrations/firstaid/` |
| `emis_aesthetic` | `migrations/aesthetic/` |
| `emis_forms` | `migrations/forms/` |

禁止用根目录迁移迁业务库（会引用平台表而失败并污染库）。`auto_migrate` 开启时各进程启动执行各自迁移目录；生产默认关闭，迁移走独立 migrate 镜像 / 作业。

## 配置

四业务服务与 platform 可共用一份 config 文件，`LoadForService` 按服务名覆盖端口与 DSN（环境变量 `EMIS_<SERVICE>_PORT` / `_MYSQL_DSN` / `_MYSQL_DATABASE`，或 `service_databases` 映射）。forms 上游地址 `forms_url` / `EMIS_FORMS_URL`，本地默认 `http://127.0.0.1:8900`，生产容器网络 `http://forms:8900`。

凭据只经环境变量注入，不写进仓库：签名私钥 `EMIS_AUTH_SIGNING_PRIVATE_KEY`（仅 platform）、introspection service token、数据库口令。

## 生产部署

1. 推送 master，GitHub Actions 跑 vet/test 并构建六镜像（五服务 + migrate）推 GHCR。
2. 服务器 `/opt/emis/deploy` 更新 compose / 脚本（如有变更）。
3. mTLS 证书：`./gen-mtls-certs.sh ./certs && chown -R 10001:10001 certs`；`renew-mtls-certs.sh` 每周 cron 检查，剩余 <14 天自动重签（保留 CA、备份旧证书，重启人工确认）。
4. 拉取并重建：

```bash
podman compose --env-file .env.prod -f docker-compose.prod.yml pull
podman compose --env-file .env.prod -f docker-compose.prod.yml up -d --force-recreate
curl -s http://127.0.0.1:8921/healthz
curl -s http://127.0.0.1:8900/healthz
```

注意：pull 到新 `latest` 后仅 `up -d` 不重建容器，必须 `--force-recreate`。

5. nginx 配置变更后 `nginx -t && nginx -s reload`。
6. 涉及 aud 变更的版本上线后，用户需重新登录。

详细步骤与回滚见后端仓库 `deploy/README.md`（已同步为文档站 deploy-runbook）。
