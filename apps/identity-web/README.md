# @emis/identity-web

EMIS 主身份认证平台前端：工号登录（滑块验证）→ 项目跳板工作台（项目卡片带 token 跳业务前端、平台菜单分组、个人资料/改密）。

- 技术栈：Vue 3.5 + TypeScript + Vite 6 + Element Plus（全量引入，见 `src/main.ts`）+ Pinia + vue-router
- 本地端口：8705（生产 nginx 18705）；`/api` 代理到 platform 后端 `http://127.0.0.1:8921`
- token 存 `sessionStorage` 键 `emis.auth`，与现有业务前端一致

```bash
pnpm install
pnpm dev         # http://127.0.0.1:8705
pnpm typecheck   # vue-tsc --noEmit
pnpm build
```

## 接口对齐（审计 platform `internal/httpapi`，2026-12-18）

| 用途 | 接口 | 备注 |
| --- | --- | --- |
| 登录 | `POST /api/v1/auth/login` | 后端实际读 `username`（兼容 userName/empid/ygid），**不读 `employeeNo`、不校验 `sliderVerification`**（滑块仅页面登录 `POST /login` 校验，终点值 `"100"`）。前端双发 `employeeNo`+`username` 并带滑块值，未拖满前端拦截。返回 `{accessToken, tokenType, expiresIn, user}` |
| 当前用户 | `GET /api/v1/auth/me` | `publicUser`：userId/userName/employeeNo/empName/deptName/phonenumber/email/hospitalName 等 |
| 项目列表 | `GET /api/v1/projects?bound=1` | 后端目前**忽略 bound**，返回可访问的全部项目（非仅已绑定院区）；前端按 `enabled` 过滤 |
| 平台菜单 | `GET /api/v1/portal/menus` | 已分组过滤：`[{groupKey, groupName, items:[{menuId, menuName, path, perms, icon}]}]` |
| 资料 | `POST /api/v1/auth/profile` | 入参 `{realName, phonenumber, email}`，返回姓名键为 `empName` |
| 改密 | `POST /api/v1/auth/password` | `{currentPassword, newPassword, confirmPassword}`，新密码 ≥8 字符、≤72 字节；成功后其他会话退出 |
| 退出 | `POST /api/v1/auth/logout` | 吊销当前 token |
| 项目跳板 | `baseUrl?access_token=&project_id=&systemid=&source=emis-auth` | 与服务端 `portalProjectCards` 一致，目标前端读参写 `emis.auth` |

响应信封 `{code, message, data}`（另带 requestId/毫秒时间戳），`code !== 200` 按错误处理；401 统一清会话跳登录。

## 已知缺口

- 平台管理页面（/users、/roles、/projects 等菜单 path）尚未迁入本应用，菜单暂链回 platform 同源路径。
- 登录滑块与 bound 过滤为前端先行，后端补齐校验/过滤后前端无需改动。
