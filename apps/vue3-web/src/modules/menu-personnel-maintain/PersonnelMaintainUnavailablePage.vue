<script setup lang="ts">
import {computed} from 'vue';
import {
  PERSONNEL_MAINTAIN_MODULE,
  personnelMaintainApiContracts,
  personnelMaintainPageContracts
} from './personnel-maintain-contract';

const currentPath = window.location.pathname;
const currentPage = computed(() => {
  const normalizedPath = currentPath.replace(/\/+$/, '') || '/';
  return personnelMaintainPageContracts.find((page) => (
    page.routePath === normalizedPath
    || `/${page.componentPath}` === normalizedPath
    || `/src/${page.componentPath}` === normalizedPath
    || page.legacyRouteName === normalizedPath.slice(1)
  )) || personnelMaintainPageContracts[0];
});

const analyzedApiCount = personnelMaintainApiContracts.filter((api) => api.status === 'ANALYZED').length;
const waitingExternalApiCount = personnelMaintainApiContracts.filter((api) => api.status === 'WAITING_EXTERNAL').length;
</script>

<template>
  <section class="personnel-maintain-status">
    <div class="personnel-maintain-status__content">
      <div class="personnel-maintain-status__header">
        <div>
          <p class="personnel-maintain-status__kicker">{{ PERSONNEL_MAINTAIN_MODULE.title }} / 迁移状态</p>
          <h1>该页面尚未接入当前后端</h1>
          <p class="personnel-maintain-status__lead">
            旧版页面、动态路由、权限模块和接口契约已完成登记。Go 服务当前仍将人员维护标记为
            <strong>ANALYZED</strong>，没有可调用的项目级人员维护 REST 资源，因此本页不会发送推断请求或展示模拟业务数据。
          </p>
        </div>
        <div class="personnel-maintain-status__badge" aria-label="当前迁移状态">等待后端资源</div>
      </div>

      <dl class="personnel-maintain-status__summary">
        <div>
          <dt>旧版业务页面</dt>
          <dd>{{ personnelMaintainPageContracts.length }}</dd>
        </div>
        <div>
          <dt>已分析接口</dt>
          <dd>{{ analyzedApiCount }}</dd>
        </div>
        <div>
          <dt>外部依赖接口</dt>
          <dd>{{ waitingExternalApiCount }}</dd>
        </div>
        <div>
          <dt>当前 REST handler</dt>
          <dd>0</dd>
        </div>
      </dl>

      <section class="personnel-maintain-status__section" aria-labelledby="current-page-title">
        <div class="personnel-maintain-status__section-heading">
          <div>
            <h2 id="current-page-title">当前菜单映射</h2>
            <p>该映射由项目会话菜单的 `path`、`component` 或旧路由名命中。</p>
          </div>
          <span class="personnel-maintain-status__code">{{ currentPage.permissionModule }}</span>
        </div>
        <dl class="personnel-maintain-status__details">
          <div><dt>页面</dt><dd>{{ currentPage.title }}</dd></div>
          <div><dt>路径</dt><dd>{{ currentPage.routePath }}</dd></div>
          <div><dt>旧组件</dt><dd>{{ currentPage.componentPath }}</dd></div>
          <div><dt>权限来源</dt><dd>项目会话 `data.menus` 与 `buttonPermissions`，模块码 {{ currentPage.permissionModule }}</dd></div>
        </dl>
      </section>

      <section class="personnel-maintain-status__section" aria-labelledby="migration-list-title">
        <div class="personnel-maintain-status__section-heading">
          <div>
            <h2 id="migration-list-title">旧版页面与权限清单</h2>
            <p>页面权限模块码来自旧版导航 SQL；最终操作授权仍以当前项目会话返回值为准。</p>
          </div>
        </div>
        <div class="personnel-maintain-status__table-wrap">
          <table>
            <thead>
              <tr>
                <th>页面</th>
                <th>项目路由</th>
                <th>权限模块</th>
                <th>接口分组</th>
                <th>状态</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="page in personnelMaintainPageContracts" :key="page.key">
                <td>{{ page.title }}</td>
                <td><code>{{ page.routePath }}</code></td>
                <td><code>{{ page.permissionModule }}</code></td>
                <td>{{ page.apiModules.length ? page.apiModules.join('、') : '未发现请求包装' }}</td>
                <td><span class="personnel-maintain-status__state">后端未注册</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="personnel-maintain-status__next" aria-labelledby="next-step-title">
        <div>
          <h2 id="next-step-title">接入条件</h2>
          <p>补齐项目级 `/api/v1/projects/{projectId}/personnel/*` 资源、项目隔离、操作权限位、审计和 OpenAPI 契约后，页面才会切换为真实列表与写操作。</p>
        </div>
        <div class="personnel-maintain-status__next-meta">
          <span>模块</span><code>{{ PERSONNEL_MAINTAIN_MODULE.moduleCode }}</code>
          <span>表</span><code>{{ PERSONNEL_MAINTAIN_MODULE.tableName }}</code>
        </div>
      </section>
    </div>
  </section>
</template>

<style scoped>
.personnel-maintain-status {
  min-height: 100%;
  padding: 28px 32px 40px;
  background: #f5f7fa;
  color: #172033;
}

.personnel-maintain-status__content {
  width: min(1180px, 100%);
  margin: 0 auto;
}

.personnel-maintain-status__header {
  display: flex;
  justify-content: space-between;
  gap: 24px;
  align-items: flex-start;
  padding-bottom: 24px;
  border-bottom: 1px solid #dfe6ee;
}

.personnel-maintain-status__kicker {
  margin: 0 0 8px;
  color: #087f78;
  font-size: 13px;
  font-weight: 700;
}

h1,
h2,
p {
  text-wrap: pretty;
}

h1 {
  margin: 0;
  font-size: 28px;
  line-height: 1.25;
  text-wrap: balance;
}

.personnel-maintain-status__lead {
  max-width: 760px;
  margin: 12px 0 0;
  color: #475569;
  font-size: 14px;
  line-height: 1.75;
}

.personnel-maintain-status__badge,
.personnel-maintain-status__state {
  flex: none;
  border: 1px solid #e8b35b;
  background: #fff8e8;
  color: #8a5512;
  font-size: 12px;
  font-weight: 700;
}

.personnel-maintain-status__badge {
  padding: 8px 12px;
  border-radius: 999px;
}

.personnel-maintain-status__summary {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 1px;
  margin: 24px 0;
  border: 1px solid #dfe6ee;
  background: #dfe6ee;
}

.personnel-maintain-status__summary div {
  padding: 16px 18px;
  background: #fff;
}

dt {
  color: #64748b;
  font-size: 12px;
}

dd {
  margin: 6px 0 0;
  overflow-wrap: anywhere;
}

.personnel-maintain-status__summary dd {
  color: #172033;
  font-size: 22px;
  font-weight: 700;
}

.personnel-maintain-status__section {
  margin-top: 24px;
  padding: 20px;
  border: 1px solid #dfe6ee;
  background: #fff;
}

.personnel-maintain-status__section-heading {
  display: flex;
  justify-content: space-between;
  gap: 18px;
  align-items: flex-start;
  margin-bottom: 16px;
}

h2 {
  margin: 0;
  font-size: 17px;
  line-height: 1.35;
}

.personnel-maintain-status__section-heading p {
  margin: 5px 0 0;
  color: #64748b;
  font-size: 13px;
  line-height: 1.5;
}

.personnel-maintain-status__code,
code {
  color: #0f625d;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
}

.personnel-maintain-status__code {
  padding: 5px 8px;
  border: 1px solid #b8ddd8;
  background: #eef9f7;
  overflow-wrap: anywhere;
}

.personnel-maintain-status__details {
  display: grid;
  grid-template-columns: minmax(100px, 0.25fr) minmax(0, 1fr);
  gap: 0;
  border-top: 1px solid #edf1f5;
}

.personnel-maintain-status__details div {
  display: contents;
}

.personnel-maintain-status__details dt,
.personnel-maintain-status__details dd {
  padding: 11px 0;
  border-bottom: 1px solid #edf1f5;
  line-height: 1.5;
}

.personnel-maintain-status__details dd {
  color: #334155;
  font-size: 13px;
}

.personnel-maintain-status__table-wrap {
  overflow-x: auto;
}

table {
  width: 100%;
  min-width: 760px;
  border-collapse: collapse;
  font-size: 13px;
}

th,
td {
  padding: 11px 10px;
  border-bottom: 1px solid #edf1f5;
  text-align: left;
  vertical-align: top;
}

th {
  color: #64748b;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

td {
  color: #334155;
}

td:first-child {
  color: #172033;
  font-weight: 600;
}

.personnel-maintain-status__state {
  display: inline-block;
  padding: 3px 7px;
  border-radius: 4px;
  white-space: nowrap;
}

.personnel-maintain-status__next {
  display: flex;
  justify-content: space-between;
  gap: 24px;
  align-items: flex-start;
  margin-top: 24px;
  padding: 18px 20px;
  border: 1px solid #b8ddd8;
  background: #eef9f7;
}

.personnel-maintain-status__next p {
  max-width: 780px;
  margin: 6px 0 0;
  color: #315e5a;
  font-size: 13px;
  line-height: 1.65;
}

.personnel-maintain-status__next-meta {
  display: grid;
  grid-template-columns: auto minmax(120px, auto);
  gap: 5px 10px;
  flex: none;
  color: #527873;
  font-size: 12px;
}

@media (max-width: 760px) {
  .personnel-maintain-status {
    padding: 20px 16px 28px;
  }

  .personnel-maintain-status__header,
  .personnel-maintain-status__next {
    display: block;
  }

  .personnel-maintain-status__badge {
    display: inline-block;
    margin-top: 16px;
  }

  .personnel-maintain-status__summary {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .personnel-maintain-status__section {
    padding: 16px;
  }

  .personnel-maintain-status__section-heading {
    display: block;
  }

  .personnel-maintain-status__code {
    display: inline-block;
    margin-top: 10px;
  }

  .personnel-maintain-status__details {
    grid-template-columns: 1fr;
  }

  .personnel-maintain-status__details dt {
    padding-bottom: 0;
    border-bottom: 0;
  }

  .personnel-maintain-status__details dd {
    padding-top: 4px;
  }

  .personnel-maintain-status__next-meta {
    margin-top: 16px;
  }
}
</style>
