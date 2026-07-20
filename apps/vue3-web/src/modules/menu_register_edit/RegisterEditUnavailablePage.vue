<script setup lang="ts">
import {computed} from 'vue';
import {
  REGISTER_EDIT_MODULE,
  registerEditApiContracts,
  registerEditPageContracts
} from './register-edit-contract';

const currentPath = window.location.pathname;
const currentPage = computed(() => {
  const normalizedPath = currentPath.replace(/\/+$/, '') || '/';
  return registerEditPageContracts.find((page) => (
    page.routePath === normalizedPath
    || `/${page.componentPath}` === normalizedPath
    || `/src/${page.componentPath}` === normalizedPath
    || `/${page.legacyRouteName}` === normalizedPath
    || normalizedPath === '/registerEdit/edit'
  )) || registerEditPageContracts[0];
});

const legacyApiCount = registerEditApiContracts.filter((api) => api.module === 'menuRegisterEdit').length;
const inferredApiCount = registerEditApiContracts.length;
</script>

<template>
  <section class="register-edit-status">
    <div class="register-edit-status__content">
      <header class="register-edit-status__header">
        <div>
          <p class="register-edit-status__kicker">{{ REGISTER_EDIT_MODULE.title }} / 迁移状态</p>
          <h1>登记编辑暂未接入当前后端</h1>
          <p class="register-edit-status__lead">
            旧版页面、动态路由、权限模块和接口调用已完成核对。当前 Go 服务没有可调用的项目级登记编辑资源，页面不会发送推断请求，也不会展示模拟业务数据。
          </p>
        </div>
        <span class="register-edit-status__badge">等待后端资源</span>
      </header>

      <dl class="register-edit-status__summary" aria-label="登记编辑迁移概览">
        <div>
          <dt>旧版业务页面</dt>
          <dd>{{ registerEditPageContracts.length }}</dd>
        </div>
        <div>
          <dt>本模块旧接口</dt>
          <dd>{{ legacyApiCount }}</dd>
        </div>
        <div>
          <dt>关联接口清单</dt>
          <dd>{{ inferredApiCount }}</dd>
        </div>
        <div>
          <dt>当前 REST handler</dt>
          <dd>0</dd>
        </div>
      </dl>

      <section class="register-edit-status__section" aria-labelledby="register-edit-current-title">
        <div class="register-edit-status__section-heading">
          <div>
            <h2 id="register-edit-current-title">当前菜单映射</h2>
            <p>路径可由项目会话菜单的 `path`、旧动态菜单名或组件路径命中。</p>
          </div>
          <code>{{ currentPage.permissionModule }}</code>
        </div>
        <dl class="register-edit-status__details">
          <div><dt>页面</dt><dd>{{ currentPage.title }}</dd></div>
          <div><dt>正式路径</dt><dd><code>{{ currentPage.routePath }}</code></dd></div>
          <div><dt>旧组件</dt><dd><code>{{ currentPage.componentPath }}</code></dd></div>
          <div><dt>旧编辑路径</dt><dd><code>/registerEdit/edit</code></dd></div>
          <div><dt>权限来源</dt><dd>项目会话 `data.menus` 与 `buttonPermissions`，业务码 <code>{{ currentPage.permissionModule }}</code></dd></div>
        </dl>
      </section>

      <section class="register-edit-status__section" aria-labelledby="register-edit-api-title">
        <div class="register-edit-status__section-heading">
          <div>
            <h2 id="register-edit-api-title">旧版接口与迁移目标</h2>
            <p>目标路径来自旧版调用上下文和迁移清单，当前均未在 Go 路由中注册。</p>
          </div>
          <span class="register-edit-status__state">ANALYZED / INFERRED</span>
        </div>
        <div class="register-edit-status__table-wrap">
          <table>
            <thead>
              <tr>
                <th>旧函数</th>
                <th>旧请求</th>
                <th>请求字段</th>
                <th>推断 REST 目标</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="api in registerEditApiContracts" :key="`${api.module}-${api.exportName}`">
                <td><code>{{ api.exportName }}</code><small>{{ api.module }}</small></td>
                <td><code>{{ api.legacyMethod }} {{ api.legacyUrl }}</code></td>
                <td>{{ api.requestFields.join('、') || '无' }}</td>
                <td><code>{{ api.inferredRestMethod }} {{ api.inferredRestPath }}</code></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="register-edit-status__next" aria-labelledby="register-edit-next-title">
        <div>
          <h2 id="register-edit-next-title">接入条件</h2>
          <p>补齐详情、字典、床位、登记保存和转归记录资源，明确项目隔离、业务权限位、审计与并发控制后，页面才会切换为真实编辑表单。</p>
        </div>
        <dl>
          <div><dt>模块</dt><dd><code>{{ REGISTER_EDIT_MODULE.moduleCode }}</code></dd></div>
          <div><dt>表</dt><dd><code>{{ REGISTER_EDIT_MODULE.tableName }}</code></dd></div>
        </dl>
      </section>
    </div>
  </section>
</template>

<style scoped>
.register-edit-status {
  min-height: 100%;
  padding: 28px 32px 40px;
  background: #f4f7f8;
  color: #18242b;
}

.register-edit-status__content {
  width: min(1240px, 100%);
  margin: 0 auto;
}

.register-edit-status__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
  padding-bottom: 24px;
  border-bottom: 1px solid #d9e2e5;
}

.register-edit-status__kicker {
  margin: 0 0 8px;
  color: #087f78;
  font-size: 13px;
  font-weight: 700;
}

h1,
h2,
p,
dl {
  margin-top: 0;
}

h1,
h2 {
  color: #18242b;
  text-wrap: balance;
}

h1 {
  max-width: 720px;
  margin-bottom: 10px;
  font-size: 28px;
  line-height: 1.25;
}

h2 {
  margin-bottom: 6px;
  font-size: 17px;
  line-height: 1.35;
}

p {
  color: #52636b;
  font-size: 13px;
  line-height: 1.6;
}

.register-edit-status__lead {
  max-width: 760px;
  margin-bottom: 0;
  font-size: 14px;
}

.register-edit-status__badge,
.register-edit-status__state {
  flex: 0 0 auto;
  padding: 7px 10px;
  border: 1px solid #e6be71;
  border-radius: 4px;
  color: #825b13;
  background: #fff8e8;
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
}

.register-edit-status__summary {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 1px;
  margin: 24px 0 30px;
  border: 1px solid #d9e2e5;
  background: #d9e2e5;
}

.register-edit-status__summary > div {
  min-height: 84px;
  padding: 14px 16px;
  background: #fff;
}

dt {
  color: #64767e;
  font-size: 12px;
}

dd {
  margin: 7px 0 0;
}

.register-edit-status__summary dd {
  color: #18242b;
  font-size: 24px;
  font-weight: 700;
  line-height: 1;
}

.register-edit-status__section {
  margin-top: 26px;
  padding-top: 20px;
  border-top: 1px solid #d9e2e5;
}

.register-edit-status__section-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 16px;
}

.register-edit-status__section-heading p {
  margin-bottom: 0;
}

.register-edit-status__section-heading > code {
  flex: 0 0 auto;
  color: #087f78;
  font-size: 12px;
  font-weight: 700;
}

.register-edit-status__details {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 28px;
  margin-bottom: 0;
}

.register-edit-status__details > div {
  display: grid;
  grid-template-columns: 88px minmax(0, 1fr);
  gap: 10px;
  padding: 11px 0;
  border-bottom: 1px solid #e6edef;
}

.register-edit-status__details dd {
  min-width: 0;
  margin: 0;
  color: #2d3e45;
  font-size: 13px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  overflow-wrap: anywhere;
}

.register-edit-status__table-wrap {
  overflow-x: auto;
  border: 1px solid #d9e2e5;
  background: #fff;
}

table {
  width: 100%;
  min-width: 930px;
  border-collapse: collapse;
  font-size: 13px;
}

th,
td {
  padding: 11px 12px;
  border-bottom: 1px solid #e6edef;
  text-align: left;
  vertical-align: top;
}

th {
  color: #52636b;
  background: #f8fafb;
  font-size: 12px;
  font-weight: 700;
}

tbody tr:last-child td {
  border-bottom: 0;
}

td code {
  color: #2d4c55;
}

td small {
  display: block;
  margin-top: 5px;
  color: #71838a;
  font-size: 11px;
}

.register-edit-status__next {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
  margin-top: 30px;
  padding: 18px 20px;
  border: 1px solid #b7d7d3;
  background: #eef8f7;
}

.register-edit-status__next p {
  max-width: 780px;
  margin-bottom: 0;
}

.register-edit-status__next dl {
  display: grid;
  grid-template-columns: auto auto;
  gap: 6px 12px;
  min-width: 245px;
  margin-bottom: 0;
}

.register-edit-status__next dd {
  margin: 0;
  color: #225b57;
}

@media (max-width: 760px) {
  .register-edit-status {
    padding: 20px 16px 28px;
  }

  .register-edit-status__header,
  .register-edit-status__next {
    display: block;
  }

  .register-edit-status__badge {
    display: inline-block;
    margin-top: 16px;
  }

  .register-edit-status__summary {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .register-edit-status__details {
    grid-template-columns: minmax(0, 1fr);
  }

  .register-edit-status__next dl {
    margin-top: 18px;
  }
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    scroll-behavior: auto !important;
    transition-duration: 0.01ms !important;
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
  }
}
</style>
