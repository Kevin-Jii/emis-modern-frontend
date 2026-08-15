---
title: 后端开发与部署
description: Go 服务启动、热更新、数据库迁移和验证命令。
---

## 服务组启动

```bash
cd ../emis-Unified-go
cp .env.example .env
# 替换 .env 中全部 change-me 值
make services-up
```

查看日志和停止：

```bash
make services-logs
make services-down
```

## 单进程运行

```bash
make run-platform
make run-emergency
make run-firstaid
make run-aesthetic
```

单独运行进程前，先配置对应 DSN、introspection 地址和服务凭据。管理端模板、Tailwind 和 Go 热更新可使用：

```bash
./scripts/dev.sh
```

## 数据库迁移

```bash
make migrate-status
make migrate-validate
make migrate-up
make migrate-create name=add_example
```

生产环境必须显式配置 Ed25519 签名私钥和随机 introspection 服务 Token。未配置时生成的临时密钥只适用于本地开发，服务重启后旧 Token 会失效。

## 提交前验证

```bash
golangci-lint run
go test ./...
go vet ./...
go mod verify
```

更完整的环境变量、迁移策略和工具链说明见[同步的开发与部署文档](/backend/reference/development/)。
