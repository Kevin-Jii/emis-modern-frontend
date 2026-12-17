![EMIS Frontend](docs/banner.png)

# EMIS 前端 Monorepo

急诊综合、院前急救、医美门诊、动态表单与工程文档站的统一前端，pnpm + Turborepo 管理，统一身份平台登录后按项目进入各业务应用。

![Vue](https://img.shields.io/badge/Vue-3.5-4FC08D?logo=vuedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![Element Plus](https://img.shields.io/badge/Element%20Plus-UI-409EFF)
![Pinia](https://img.shields.io/badge/Pinia-Store-FFD859)
![pnpm](https://img.shields.io/badge/pnpm-9.5-F69220?logo=pnpm&logoColor=white)
![Turborepo](https://img.shields.io/badge/Turborepo-Build-EF4444?logo=turborepo&logoColor=white)
![Astro](https://img.shields.io/badge/Astro-5-FF5D01?logo=astro&logoColor=white)
![Starlight](https://img.shields.io/badge/Starlight-Docs-8B5CF6)

| 应用 | 本地端口 | 生产端口 | 说明 |
| --- | ---: | ---: | --- |
| vue3-web | 8706 | 18706 | 急诊综合系统 |
| doctor-remote | 8710 | 18710 | 医生工作站 |
| first-aid-web | 8711 | 18711 | 院前急救 |
| dynamic-form-web | 8712 | 18712 | 动态表单 |
| aesthetic-web | 8713 | 18713 | 医美门诊 |
| docs | 4321 | 18714 | Astro 工程文档站 |

## 文档

完整文档：https://tower.usove.online:18714/

## 快速开始

```bash
pnpm install
pnpm dev
```

构建单个应用前先构建共享包（turbo 自动处理依赖）：

```bash
pnpm exec turbo run build --filter=@emis/emergency-suite...
```

## License

[MIT](LICENSE)
