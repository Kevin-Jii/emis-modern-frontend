<script setup lang="ts">
import {Refresh, Search} from '@element-plus/icons-vue';
import {ElButton, ElSkeleton, ElSkeletonItem} from 'element-plus';
import {computed, onBeforeUnmount, onMounted, ref, watch} from 'vue';
import type {BusinessApplication} from '../application-registry';

const props = defineProps<{
  applications: BusinessApplication[];
  projectId?: string;
  userName: string;
  departmentName: string;
  loading?: boolean;
  error?: string;
}>();

const emit = defineEmits<{open: [application: BusinessApplication]; retry: []; home: []}>();
const keyword = ref('');
const favoriteKeys = ref<string[]>([]);
const usageCounts = ref<Record<string, number>>({});
const contextMenu = ref<{application: BusinessApplication; x: number; y: number} | null>(null);
const personalizationKey = computed(() => `emis:application-center:${props.projectId || 'default'}:${props.userName || 'anonymous'}`);
const visibleApplications = computed(() => {
  const value = keyword.value.trim().toLowerCase();
  if (!value) return props.applications;
  return props.applications.filter(application => [application.name, application.description]
    .some(text => text.toLowerCase().includes(value)));
});
const favoriteApplications = computed(() => visibleApplications.value.filter(application => favoriteKeys.value.includes(application.id)));
const frequentApplications = computed(() => visibleApplications.value
  .filter(application => (usageCounts.value[application.id] || 0) > 0)
  .sort((left, right) => (usageCounts.value[right.id] || 0) - (usageCounts.value[left.id] || 0))
  .slice(0, 8));
const applicationSections = computed(() => [
  ...(favoriteApplications.value.length ? [{id: 'favorites', title: '我的收藏', applications: favoriteApplications.value}] : []),
  ...(frequentApplications.value.length ? [{id: 'frequent', title: '常用应用', applications: frequentApplications.value}] : []),
  {id: 'all', title: '全部应用', applications: visibleApplications.value}
]);

function loadPersonalization() {
  try {
    const stored = JSON.parse(localStorage.getItem(personalizationKey.value) || '{}') as {favorites?: unknown; usage?: unknown};
    favoriteKeys.value = Array.isArray(stored.favorites) ? stored.favorites.filter(value => typeof value === 'string') as string[] : [];
    usageCounts.value = stored.usage && typeof stored.usage === 'object' ? stored.usage as Record<string, number> : {};
  } catch {
    favoriteKeys.value = [];
    usageCounts.value = {};
  }
}

function persistPersonalization() {
  try { localStorage.setItem(personalizationKey.value, JSON.stringify({favorites: favoriteKeys.value, usage: usageCounts.value})); } catch { /* local personalization is optional */ }
}

function openApplication(application: BusinessApplication) {
  usageCounts.value = {...usageCounts.value, [application.id]: (usageCounts.value[application.id] || 0) + 1};
  persistPersonalization();
  contextMenu.value = null;
  emit('open', application);
}

function openContextMenu(application: BusinessApplication, event: MouseEvent) {
  contextMenu.value = {application, x: Math.min(event.clientX, window.innerWidth - 190), y: Math.min(event.clientY, window.innerHeight - 70)};
}

function toggleFavorite(application: BusinessApplication) {
  favoriteKeys.value = favoriteKeys.value.includes(application.id)
    ? favoriteKeys.value.filter(key => key !== application.id)
    : [...favoriteKeys.value, application.id];
  persistPersonalization();
  contextMenu.value = null;
}

function closeContextMenu() { contextMenu.value = null; }

watch(personalizationKey, loadPersonalization);
onMounted(() => { loadPersonalization(); window.addEventListener('click', closeContextMenu); });
onBeforeUnmount(() => window.removeEventListener('click', closeContextMenu));
</script>

<template>
  <div class="application-center">
    <header class="center-topbar">
      <button class="suite-brand" type="button" title="返回工作台" aria-label="返回工作台" @click="emit('home')">
        <img class="suite-brand-mark" src="/favicon.svg" alt="" />
        <span>
          <strong>急诊综合系统</strong>
          <small>业务管理平台</small>
        </span>
      </button>
      <div class="center-user">
        <span>
          <strong>{{ userName }}</strong>
          <small>{{ departmentName }}</small>
        </span>
        <span class="center-user-avatar">{{ userName.slice(-1) || '用' }}</span>
      </div>
    </header>

    <div class="center-layout">
      <main class="center-main">
        <section class="center-heading" aria-labelledby="application-center-title">
          <div class="heading-copy">
            <h1 id="application-center-title">应用中心</h1>
            <span>业务系统入口</span>
          </div>
          <label class="application-search">
            <Search aria-hidden="true" />
            <input v-model="keyword" type="search" placeholder="搜索应用名称" aria-label="搜索应用" />
          </label>
        </section>

        <section v-if="loading" class="application-directory" aria-label="正在加载应用">
          <div class="directory-heading"><strong>全部应用</strong></div>
          <div class="application-list application-list-loading">
            <ElSkeleton v-for="index in 5" :key="index" animated class="application-row application-skeleton">
              <template #template><ElSkeletonItem variant="rect" class="skeleton-icon" /><span><ElSkeletonItem variant="h3" /><ElSkeletonItem variant="text" /></span></template>
            </ElSkeleton>
          </div>
        </section>

        <section v-else-if="error" class="application-empty" role="alert">
          <strong>应用目录加载失败</strong>
          <span>{{ error }}</span>
          <ElButton :icon="Refresh" @click="emit('retry')">重新加载</ElButton>
        </section>

        <div v-else-if="visibleApplications.length" class="application-sections">
          <section v-for="section in applicationSections" :key="section.id" class="application-section" :aria-labelledby="`application-section-${section.id}`">
            <div class="section-heading"><h2 :id="`application-section-${section.id}`">{{ section.title }}</h2><span v-if="section.id === 'all'">{{ section.applications.length }} 个应用</span></div>
            <div class="application-launch-grid">
              <button v-for="application in section.applications" :key="`${section.id}-${application.id}`" class="application-launch-item" type="button" @click="openApplication(application)" @contextmenu.prevent="openContextMenu(application, $event)">
                <span class="application-icon" aria-hidden="true"><component :is="application.icon" /></span>
                <span class="application-launch-copy"><strong>{{ application.name }}</strong><small v-if="section.id !== 'all'">{{ application.description }}</small></span>
                <span v-if="favoriteKeys.includes(application.id)" class="application-favorite-mark" aria-label="已收藏">常用</span>
              </button>
            </div>
          </section>
          <div v-if="contextMenu" class="application-context-menu" :style="{left: `${contextMenu.x}px`, top: `${contextMenu.y}px`}" role="menu" @click.stop>
            <button type="button" role="menuitem" @click="toggleFavorite(contextMenu.application)">{{ favoriteKeys.includes(contextMenu.application.id) ? '取消收藏' : '收藏应用' }}</button>
          </div>
        </div>

        <section v-else class="application-empty">
          <strong>没有匹配的应用</strong>
          <span>请更换搜索关键词</span>
        </section>
      </main>
    </div>
  </div>
</template>

<style scoped>
.application-center {
  min-height: 100dvh;
  color: #25313d;
  background: #f3f5f7;
}

.center-topbar {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  height: 56px;
  align-items: center;
  justify-content: space-between;
  padding: 0 24px;
  color: #fff;
  background: #0b56ad;
  box-shadow: 0 1px 3px rgb(0 37 98 / 18%);
}

.suite-brand,
.center-user,
.suite-brand > span,
.center-user > span {
  display: flex;
  align-items: center;
}

.suite-brand {
  gap: 12px;
  padding: 0;
  border: 0;
  color: inherit;
  background: transparent;
  cursor: pointer;
  font: inherit;
  text-align: left;
  text-decoration: none;
}

.suite-brand:focus-visible { outline: 2px solid rgb(255 255 255 / 82%); outline-offset: 4px; }

.suite-brand-mark {
  width: 34px;
  height: 34px;
  flex: 0 0 34px;
  border-radius: 8px;
  box-shadow: 0 0 0 1px rgb(255 255 255 / 18%);
}

.suite-brand > span,
.center-user > span {
  min-width: 0;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
}

.suite-brand strong { font-size: 14px; }
.suite-brand small,
.center-user small { color: rgb(255 255 255 / 76%); font-size: 11px; }

.center-user { gap: 10px; }
.center-user strong { font-size: 12px; font-weight: 650; }
.center-user-avatar {
  display: grid;
  width: 32px;
  height: 32px;
  place-items: center;
  border-radius: 50%;
  color: #fff;
  background: rgb(255 255 255 / 16%);
  box-shadow: inset 0 0 0 1px rgb(255 255 255 / 24%);
  font-size: 12px;
  font-weight: 700;
}

.center-layout {
  display: grid;
  min-height: calc(100dvh - 56px);
  grid-template-columns: minmax(0, 1fr);
}

.center-main {
  min-width: 0;
  padding: 26px 32px 48px;
}

.center-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 18px;
}

.heading-copy { display: grid; gap: 4px; }
.center-heading h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 680;
  letter-spacing: 0;
}
.heading-copy > span { color: #8995a2; font-size: 11px; }

.application-search {
  display: flex;
  width: min(280px, 100%);
  height: 34px;
  align-items: center;
  gap: 9px;
  padding: 0 10px;
  border: 1px solid #d8dee7;
  border-radius: 4px;
  background: #fff;
}

.application-search:focus-within {
  border-color: var(--emis-blue);
  box-shadow: 0 0 0 3px rgb(12 104 214 / 12%);
}

.application-search svg { width: 17px; color: #8995a4; }
.application-search input {
  min-width: 0;
  flex: 1;
  border: 0;
  outline: 0;
  color: #1f2a37;
  background: transparent;
  font: inherit;
}
.application-search input::placeholder { color: #97a2b0; }

.application-section { margin-bottom: 30px; }
.section-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.section-heading h2 { margin: 0; color: #303b47; font-size: 14px; font-weight: 680; }
.section-heading span { color: #9aa4ae; font-size: 11px; }
.application-launch-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(148px, 1fr));
  gap: 14px 16px;
}
.application-launch-item {
  position: relative;
  display: grid;
  min-width: 0;
  min-height: 128px;
  place-items: center;
  align-content: center;
  gap: 10px;
  padding: 16px 10px 14px;
  border: 0;
  border-radius: 0;
  color: #263442;
  background: transparent;
  cursor: pointer;
  font: inherit;
  text-align: center;
}
.application-launch-item:hover,
.application-launch-item:focus-visible { background: transparent; outline: 0; }
.application-launch-item:active { background: transparent; }
.application-icon {
  display: grid;
  width: 48px;
  height: 48px;
  place-items: center;
  border: 1px solid #dbe6f2;
  border-radius: 8px;
  color: #0b56ad;
  background: #f2f7fc;
}
.application-icon svg { width: 25px; height: 25px; }
.application-launch-copy { display: grid; min-width: 0; gap: 5px; }
.application-launch-copy strong { overflow: hidden; max-width: 120px; font-size: 13px; font-weight: 680; text-overflow: ellipsis; white-space: nowrap; }
.application-launch-item:hover .application-launch-copy strong,
.application-launch-item:focus-visible .application-launch-copy strong { color: #0b56ad; }
.application-launch-copy small { overflow: hidden; max-width: 130px; color: #7d8996; font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.application-favorite-mark { position: absolute; top: 8px; right: 9px; color: #0b56ad; font-size: 10px; }
.application-context-menu { position: fixed; z-index: 30; min-width: 168px; padding: 4px; border: 1px solid #d7dfe7; border-radius: 4px; background: #fff; box-shadow: 0 6px 18px rgb(23 44 70 / 15%); }
.application-context-menu button { display: block; width: 100%; padding: 8px 10px; border: 0; border-radius: 3px; color: #354352; background: transparent; cursor: pointer; font: inherit; font-size: 12px; text-align: left; }
.application-context-menu button:hover { color: #0b56ad; background: #f1f5f9; }
.application-list-loading { display: grid; gap: 0; padding: 10px; }
.application-skeleton { display: grid; min-height: 68px; grid-template-columns: 40px minmax(0, 1fr); align-items: center; gap: 12px; border: 0; border-bottom: 1px solid #edf0f3; border-radius: 0; box-shadow: none; cursor: default; }
.application-skeleton :deep(.el-skeleton__template) { display: contents; }
.application-skeleton :deep(.skeleton-icon) { width: 40px; height: 40px; border-radius: 6px; }
.application-skeleton :deep(.el-skeleton__template > span) { display: grid; gap: 10px; padding-top: 5px; }
.application-skeleton :deep(.el-skeleton__h3) { width: 42%; }

.application-empty {
  display: grid;
  min-height: 240px;
  place-content: center;
  gap: 7px;
  color: #8793a2;
  text-align: center;
}
.application-empty strong { color: #526070; }

@media (max-width: 900px) {
  .center-main { padding-right: 20px; padding-left: 20px; }
}

@media (max-width: 620px) {
  .center-topbar { padding: 0 16px; }
  .center-user > span { display: none; }
  .center-main { padding: 22px 16px 36px; }
  .center-heading { align-items: stretch; flex-direction: column; }
  .application-search { width: 100%; }
  .application-launch-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .application-launch-item { min-height: 116px; }
}

@media (prefers-reduced-motion: reduce) {
  .application-launch-item { transition: none; }
}
</style>
