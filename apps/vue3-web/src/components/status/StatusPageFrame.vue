<script setup lang="ts">
import portalAppsBackground from '../../assets/medical-route/portal-apps.png';

defineProps<{
  pageLabel: string;
}>();

const emit = defineEmits<{home: []}>();
const currentYear = new Date().getFullYear();
</script>

<template>
  <div
    class="status-page-frame"
    :style="{'--status-page-background': `url(${portalAppsBackground})`}"
  >
    <header class="status-page-header">
      <button class="status-page-brand" type="button" title="返回应用中心" @click="emit('home')">
        <img src="/favicon.svg" alt="" />
        <span>
          <strong>急诊综合系统</strong>
          <small>业务管理平台</small>
        </span>
      </button>
      <span class="sr-only">{{ pageLabel }}</span>
    </header>

    <main class="status-page-main">
      <slot />
    </main>

    <footer class="status-page-footer">
      <span>&copy; {{ currentYear }} 急诊综合系统 版权所有</span>
      <i aria-hidden="true"></i>
      <span>建议使用 Chrome 120+ 及以上版本浏览器</span>
    </footer>
  </div>
</template>

<style scoped>
.status-page-frame {
  display: grid;
  min-width: 320px;
  min-height: 100dvh;
  grid-template-rows: auto minmax(0, 1fr) auto;
  overflow: hidden;
  color: #102b52;
  background-color: #f4f8ff;
  background-image: var(--status-page-background);
  background-position: center top;
  background-size: cover;
}

.status-page-header {
  display: flex;
  min-height: 106px;
  align-items: center;
  padding: 20px clamp(24px, 3.1vw, 48px);
}

.status-page-brand {
  display: inline-flex;
  align-items: center;
  gap: 18px;
  padding: 0;
  border: 0;
  color: #102b52;
  background: transparent;
  cursor: pointer;
  font: inherit;
  text-align: left;
}

.status-page-brand img {
  width: 54px;
  height: 54px;
  flex: 0 0 54px;
  border-radius: 12px;
  box-shadow: 0 8px 22px rgb(19 91 186 / 16%);
}

.status-page-brand span {
  display: grid;
  gap: 3px;
}

.status-page-brand strong {
  color: #0d2850;
  font-size: 25px;
  font-weight: 760;
  line-height: 1.2;
}

.status-page-brand small {
  color: #587092;
  font-size: 16px;
  line-height: 1.25;
}

.status-page-brand:focus-visible {
  border-radius: 8px;
  outline: 3px solid rgb(12 104 214 / 28%);
  outline-offset: 6px;
}

.status-page-main {
  display: grid;
  min-height: 0;
  place-items: center;
  padding: 10px clamp(20px, 4vw, 64px) 22px;
}

.status-page-footer {
  display: flex;
  min-height: 64px;
  align-items: center;
  justify-content: center;
  gap: 20px;
  padding: 12px 24px 22px;
  color: #60718b;
  font-size: 13px;
  line-height: 1.4;
}

.status-page-footer i {
  width: 1px;
  height: 15px;
  background: #8190a4;
}

@media (max-width: 760px) {
  .status-page-frame {
    overflow: auto;
    background-position: 58% top;
  }

  .status-page-header {
    min-height: 82px;
    padding: 18px 20px;
  }

  .status-page-brand { gap: 12px; }
  .status-page-brand img { width: 42px; height: 42px; flex-basis: 42px; border-radius: 9px; }
  .status-page-brand strong { font-size: 19px; }
  .status-page-brand small { font-size: 12px; }
  .status-page-main { padding: 8px 18px 28px; }
  .status-page-footer { min-height: 48px; padding: 10px 18px 16px; font-size: 11px; }
  .status-page-footer i,
  .status-page-footer span:last-child { display: none; }
}
</style>
