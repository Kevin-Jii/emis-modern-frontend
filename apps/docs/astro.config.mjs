import starlight from '@astrojs/starlight';
import {defineConfig} from 'astro/config';
import starlightOpenAPI from 'starlight-openapi';
import remarkFlowDiagram from './src/plugins/remark-flow-diagram.mjs';

export default defineConfig({
  markdown: {
    remarkPlugins: [remarkFlowDiagram]
  },
  integrations: [
    starlight({
      title: 'EMIS 工程文档',
      description: 'EMIS 现代化前端、Go 服务与接口契约的统一工程文档。',
      locales: {
        root: {label: '简体中文', lang: 'zh-CN'}
      },
      favicon: '/favicon.png',
      logo: {
        src: './src/assets/emis-logo.png',
        alt: 'EMIS',
        replacesTitle: false
      },
      customCss: ['./src/styles/custom.css'],
      components: {
        Head: './src/components/Head.astro'
      },
      lastUpdated: true,
      pagination: true,
      head: [
        {
          tag: 'meta',
          attrs: {name: 'theme-color', content: '#0f766e'}
        }
      ],
      plugins: [
        starlightOpenAPI([
          {
            base: 'api/reference',
            schema: './specs/emis-openapi.yaml',
            sidebar: {
              label: 'OpenAPI 接口参考',
              collapsed: true,
              operations: {labels: 'summary'}
            }
          }
        ])
      ],
      sidebar: [
        {
          label: '开始',
          items: [
            {label: '首页', link: '/'},
            {label: '本地启动', link: '/guides/getting-started/'},
            {label: '系统架构', link: '/guides/architecture/'},
            {label: '目录与边界', link: '/guides/project-structure/'}
          ]
        },
        {
          label: '平台专题',
          items: [
            {label: '多院区三级模型', link: '/guides/campus-model/'},
            {label: '电子病历编辑器', link: '/guides/medical-record-editor/'},
            {label: '认证桌面端', link: '/guides/desktop/'}
          ]
        },
        {
          label: '前端工程',
          items: [
            {label: '业务应用', link: '/frontend/apps/'},
            {label: '菜单与路由', link: '/frontend/menu-routes/'},
            {label: '共享包与插件', link: '/frontend/packages-and-plugins/'},
            {label: '开发约定', link: '/frontend/development/'},
            {
              label: '现有专题文档',
              collapsed: true,
              autogenerate: {directory: 'frontend/reference'}
            }
          ]
        },
        {
          label: 'Go 后端',
          items: [
            {label: '服务总览', link: '/backend/overview/'},
            {label: '开发与部署', link: '/backend/development/'},
            {
              label: '后端专题文档',
              collapsed: true,
              autogenerate: {directory: 'backend/reference'}
            }
          ]
        },
        {
          label: 'API',
          items: [
            {label: '接口使用说明', link: '/api/'},
            {label: 'OpenAPI 接口参考', link: '/api/reference/'}
          ]
        },
        {
          label: '维护',
          items: [{label: '文档维护', link: '/maintenance/docs/'}]
        }
      ]
    })
  ]
});
