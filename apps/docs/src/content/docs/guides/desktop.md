---
title: 认证桌面端
description: EMIS 认证平台原生桌面端 emis-desktop：功能、跳板契约、院区切换与版本更新。
---

认证平台桌面端 `emis-desktop` 是 Go 1.27 + MyGo 原生桌面程序（无 WebView），替代原 Web 管理端作为统一入口：登录后在工作台选择项目，业务系统经系统浏览器跳板打开，平台管理在原生页内完成。

## 功能

- **登录**：工号密码 + 滑动验证（`sliderVerification=100`），记住账号密码（存系统安全存储）、密码小眼睛、API 请求地址可输入并持久化（登录成功一次后本机不再需要输入）。
- **工作台**：六边形项目入口，深/浅双主题 GPU 背景随主题切换；只显示已绑定项目（`GET /api/v1/projects?bound=1`）。
- **院区切换**：按「本机偏好 → 默认院区 → 第一归属」解析当前院区，切换持久化并刷新项目列表，跳板透传 `campus_id`；无归属显示全部院区。见[多院区三级模型](/guides/campus-model/)。
- **平台管理**：项目 / 院区 / 用户 / 角色 / 部门 / 菜单 / 字典（左右双列）/ 知识库 / 药品 / 文件 / 配置 / 日志原生页；菜单可见性以 `GET /api/v1/portal/menus` 为准，角色权限树按模块折叠、勾选联动，标识字段编辑锁定。
- **通知**：列表/已读 + SSE 实时摘要，断线回退 REST、60 秒重连。
- **文件**：上传真实字节进度 + Message 消息提示，文件用途分类下拉与筛选。
- **认证状态**：顶栏 Wi-Fi 图标在线绿/离线红，`GET /healthz` 探活每 1 分钟复查。

## 跳板契约

业务项目走系统浏览器打开：

```text
baseUrl?access_token=&project_id=&systemid=&source=emis-auth&campus_id=
```

桌面端校验 http/https 与 token/projectID 后打开。后续计划以服务端一次性 web-launch code 替换长期 Token query。

## 数据与安全

- 只访问 platform HTTP API，不连 MySQL、不导入后端 internal 包；默认 `http://127.0.0.1:8921`（环境变量 `EMIS_PLATFORM_URL` 或登录页地址覆盖）。
- 登录令牌与记住的密码只进系统安全存储（Keychain / Credential Manager / Secret Service），本地 JSON 只记工号、主题与 API 地址。
- HTTP 超时 15 秒，响应上限 4MB / 下载 32MB。

## 版本更新

- 后端配置驱动 `desktop_update` 段（最新版 / 最低支持版 / 下载地址 / 更新说明 / 强制更新 / 清单目录），公开接口 `GET /api/v1/desktop/version?platform=&current=` 与清单托管 `GET /api/v1/desktop/updates/{file}`（防路径穿越）。
- 桌面端启动后台检查 + 每天一次，新版弹窗（更新说明 / 立即下载 / 稍后 / 跳过此版本），强制更新不可关闭。
- 发布新版：改后端配置 + 放签名清单 + 重启 platform，nginx 不改。签名密钥由发布人保管（`go tool mygo keygen`），公钥填 `mygo.json` 的 `updates.publicKey` 与生产 url。

## 构建

```bash
go tool mygo doctor   # 环境检查
go tool mygo dev      # 本地运行
go test ./...         # 测试（含视觉基线）
go tool mygo build -platform darwin/arm64   # 打包（另支持 windows/amd64、linux/amd64）
```

编码规范见桌面端仓库 `docs/CODE_STYLE.md`：根目录只留装配入口，业务在 `internal/app` 按域分文件，单文件约 800 行内。
