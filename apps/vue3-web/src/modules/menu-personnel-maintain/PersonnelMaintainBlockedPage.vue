<script setup lang="ts">
import {computed} from 'vue';
import {useRoute} from 'vue-router';
import {
  PERSONNEL_MAINTAIN_MODULE,
  personnelMaintainBlockedPage,
  personnelMaintainPageContracts
} from './personnel-maintain-contract';

const route = useRoute();

const currentPage = computed(() => {
  const normalizedPath = route.path.replace(/\/+$/, '') || '/';
  return personnelMaintainPageContracts.find((page) => (
    page.routePath === normalizedPath
    || `/${page.componentPath}` === normalizedPath
    || `/src/${page.componentPath}` === normalizedPath
    || page.legacyRouteName === normalizedPath.slice(1)
  )) || personnelMaintainPageContracts.find((page) => page.key === 'maintain-incident')!;
});

const blockedPage = computed(() => personnelMaintainBlockedPage(currentPage.value.key));
</script>

<template>
  <section class="personnel-blocked">
    <div class="personnel-blocked__content">
      <header class="personnel-blocked__header">
        <div>
          <p class="personnel-blocked__kicker">{{ PERSONNEL_MAINTAIN_MODULE.title }} / 迁移阻塞</p>
          <h1>{{ currentPage.title }}尚未接入本地数据契约</h1>
          <p class="personnel-blocked__lead">
            {{ blockedPage?.summary || '当前页面缺少可验证的本地数据契约，因此不会发送推断请求，也不会展示模拟业务数据。' }}
          </p>
        </div>
        <div class="personnel-blocked__badge">缺少本地契约</div>
      </header>

      <dl class="personnel-blocked__summary">
        <div>
          <dt>页面</dt>
          <dd>{{ currentPage.title }}</dd>
        </div>
        <div>
          <dt>路径</dt>
          <dd><code>{{ currentPage.routePath }}</code></dd>
        </div>
        <div>
          <dt>权限模块</dt>
          <dd><code>{{ currentPage.permissionModule }}</code></dd>
        </div>
        <div>
          <dt>已登记接口</dt>
          <dd>{{ currentPage.apiModules.length }}</dd>
        </div>
      </dl>

      <section class="personnel-blocked__section" aria-labelledby="missing-title">
        <h2 id="missing-title">阻塞证据</h2>
        <p>只有 Go 已有真实表、迁移和领域模型，或能基于现有真实表新增 REST 时，才会切换为业务页。</p>
        <ul>
          <li v-for="item in blockedPage?.missingArtifacts || []" :key="item">{{ item }}</li>
        </ul>
      </section>

      <section class="personnel-blocked__section" aria-labelledby="reuse-title">
        <h2 id="reuse-title">不能复用的现有资源</h2>
        <p>下列表或模块已经存在，但字段、权限和业务含义都对不上当前页面，不能据此发明 CRUD。</p>
        <ul>
          <li v-for="item in blockedPage?.rejectedReuse || []" :key="item">{{ item }}</li>
        </ul>
      </section>

      <section class="personnel-blocked__next" aria-labelledby="next-title">
        <div>
          <h2 id="next-title">解除阻塞的条件</h2>
          <p>
            需要先补齐可验证的本地表结构、字段契约、项目隔离、权限模块和 OpenAPI。
            在此之前本页保持迁移状态，不调用 legacy `.json` 接口，也不写入 mock 医疗数据。
          </p>
        </div>
        <div class="personnel-blocked__meta">
          <span>状态</span><code>{{ blockedPage?.status || 'BLOCKED_NO_LOCAL_CONTRACT' }}</code>
          <span>模块</span><code>{{ PERSONNEL_MAINTAIN_MODULE.moduleCode }}</code>
        </div>
      </section>
    </div>
  </section>
</template>

<style scoped>
.personnel-blocked {
  min-height: 100%;
  padding: 28px 32px 40px;
  background: #f5f7fa;
  color: #172033;
}

.personnel-blocked__content {
  width: min(980px, 100%);
  margin: 0 auto;
}

.personnel-blocked__header {
  display: flex;
  justify-content: space-between;
  gap: 24px;
  align-items: flex-start;
  padding-bottom: 24px;
  border-bottom: 1px solid #dfe6ee;
}

.personnel-blocked__kicker {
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

.personnel-blocked__lead {
  max-width: 720px;
  margin: 12px 0 0;
  color: #475569;
  font-size: 14px;
  line-height: 1.75;
}

.personnel-blocked__badge {
  flex: none;
  padding: 8px 12px;
  border: 1px solid #e8b35b;
  border-radius: 999px;
  background: #fff8e8;
  color: #8a5512;
  font-size: 12px;
  font-weight: 700;
}

.personnel-blocked__summary {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 1px;
  margin: 24px 0;
  border: 1px solid #dfe6ee;
  background: #dfe6ee;
}

.personnel-blocked__summary div {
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
  color: #172033;
  font-size: 16px;
  font-weight: 700;
}

.personnel-blocked__section {
  margin-top: 24px;
  padding: 20px;
  border: 1px solid #dfe6ee;
  background: #fff;
}

h2 {
  margin: 0;
  font-size: 17px;
  line-height: 1.35;
}

.personnel-blocked__section p,
.personnel-blocked__next p {
  margin: 8px 0 0;
  color: #475569;
  font-size: 13px;
  line-height: 1.65;
}

.personnel-blocked__section ul {
  margin: 14px 0 0;
  padding-left: 18px;
  color: #334155;
  font-size: 13px;
  line-height: 1.7;
}

.personnel-blocked__next {
  display: flex;
  justify-content: space-between;
  gap: 24px;
  align-items: flex-start;
  margin-top: 24px;
  padding: 18px 20px;
  border: 1px solid #b8ddd8;
  background: #eef9f7;
}

.personnel-blocked__meta {
  display: grid;
  grid-template-columns: auto minmax(140px, auto);
  gap: 5px 10px;
  flex: none;
  color: #527873;
  font-size: 12px;
}

code {
  color: #0f625d;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
}

@media (max-width: 760px) {
  .personnel-blocked {
    padding: 20px 16px 28px;
  }

  .personnel-blocked__header,
  .personnel-blocked__next {
    display: block;
  }

  .personnel-blocked__badge {
    display: inline-block;
    margin-top: 16px;
  }

  .personnel-blocked__summary {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .personnel-blocked__section {
    padding: 16px;
  }

  .personnel-blocked__meta {
    margin-top: 16px;
  }
}
</style>
