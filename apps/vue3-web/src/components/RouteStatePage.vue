<script setup lang="ts">
import missingRouteImage from '../assets/medical-route/route-missing.png';
import emptyPageImage from '../assets/medical-route/route-empty.png';

const props = defineProps<{
  kind: 'missing-route' | 'empty-page';
  path: string;
  title: string;
}>();

const isMissingRoute = () => props.kind === 'missing-route';
</script>

<template>
  <section class="route-state" :class="`route-state-${props.kind}`" role="status">
    <div class="route-state-image" aria-hidden="true">
      <img :src="isMissingRoute() ? missingRouteImage : emptyPageImage" alt="" />
    </div>
    <div class="route-state-copy">
      <span v-if="isMissingRoute()" class="route-state-code">404</span>
      <h1>{{ isMissingRoute() ? '缺少路由配置' : '空空如也' }}</h1>
      <p v-if="isMissingRoute()">当前菜单没有对应的前端路由，暂时无法进入业务页面。</p>
      <p v-else>路由已登记，但页面组件尚未配置。</p>
      <code>{{ props.title }} · {{ props.path }}</code>
    </div>
  </section>
</template>

<style scoped>
.route-state {
  display: flex;
  min-height: 100%;
  align-items: center;
  justify-content: center;
  gap: 28px;
  padding: 48px clamp(24px, 6vw, 72px);
  background: #f5f7fa;
}

.route-state-image {
  display: grid;
  width: 104px;
  height: 104px;
  flex: 0 0 auto;
  place-items: center;
  border: 1px solid #c6def8;
  border-radius: 12px;
  background: #eaf4ff;
}

.route-state-image img {
  width: 72px;
  height: 72px;
  object-fit: contain;
}

.route-state-empty-page .route-state-image {
  border-color: #c9e6d1;
  background: #eef9f0;
}

.route-state-copy {
  max-width: 480px;
}

.route-state-code {
  display: block;
  margin-bottom: 4px;
  color: #0c68d6;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: .08em;
}

h1 {
  margin: 0 0 10px;
  color: #303133;
  font-size: 24px;
  font-weight: 650;
  line-height: 1.25;
}

p {
  margin: 0 0 14px;
  color: #606266;
  font-size: 13px;
  line-height: 1.65;
}

code {
  color: #909399;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  overflow-wrap: anywhere;
}

@media (max-width: 560px) {
  .route-state {
    flex-direction: column;
    align-items: flex-start;
    gap: 18px;
    padding: 32px 24px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .route-state-image img { transition: none; }
}
</style>

