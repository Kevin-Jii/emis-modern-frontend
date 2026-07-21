<script setup lang="ts">
import {HomeFilled, RefreshRight, WarningFilled} from '@element-plus/icons-vue';
import StatusPageFrame from './StatusPageFrame.vue';

defineProps<{
  message?: string;
}>();

const emit = defineEmits<{home: []; retry: []}>();
</script>

<template>
  <StatusPageFrame page-label="500 系统暂时不可用" @home="emit('home')">
    <section class="system-error-page" aria-labelledby="system-error-title" role="alert">
      <div class="error-status-block">
        <span class="error-code" aria-hidden="true">500</span>
        <span class="error-icon" aria-hidden="true"><WarningFilled /></span>
      </div>

      <div class="error-copy">
        <span class="error-kicker">服务响应异常</span>
        <h1 id="system-error-title">系统暂时不可用</h1>
        <p>页面加载时遇到异常，请重新加载。若问题持续出现，请联系系统管理员。</p>

        <div class="error-actions">
          <button class="error-button error-button-primary" type="button" @click="emit('retry')">
            <RefreshRight aria-hidden="true" />
            <span>重新加载</span>
          </button>
          <button class="error-button error-button-secondary" type="button" @click="emit('home')">
            <HomeFilled aria-hidden="true" />
            <span>返回首页</span>
          </button>
        </div>

        <details v-if="message" class="error-detail">
          <summary>查看错误信息</summary>
          <p>{{ message }}</p>
        </details>
      </div>

      <aside class="recovery-note">
        <strong>建议操作</strong>
        <ol>
          <li>确认网络连接正常后重新加载页面</li>
          <li>记录当前操作步骤和错误信息</li>
          <li>仍无法恢复时联系系统管理员</li>
        </ol>
      </aside>
    </section>
  </StatusPageFrame>
</template>

<style scoped>
.system-error-page {
  display: grid;
  width: min(1040px, 100%);
  grid-template-columns: minmax(230px, .72fr) minmax(390px, 1fr) minmax(220px, .58fr);
  align-items: center;
  gap: clamp(28px, 4vw, 54px);
  padding: 38px 0 64px;
}

.error-status-block {
  position: relative;
  display: grid;
  min-height: 260px;
  align-content: center;
  border-left: 6px solid #d16b28;
  padding-left: 26px;
}

.error-code {
  display: block;
  color: #174f9e;
  font-size: clamp(104px, 10vw, 148px);
  font-weight: 820;
  letter-spacing: 0;
  line-height: .9;
  text-shadow: 0 11px 24px rgb(31 85 160 / 13%);
}

.error-icon {
  display: grid;
  width: 54px;
  height: 54px;
  place-items: center;
  margin: 18px 0 0 8px;
  border-radius: 8px;
  color: #c65d1d;
  background: #fff3e8;
  box-shadow: inset 0 0 0 1px rgb(209 107 40 / 18%);
}

.error-icon svg { width: 30px; height: 30px; }

.error-copy {
  display: grid;
  align-content: center;
}

.error-kicker {
  margin-bottom: 12px;
  color: #b74e14;
  font-size: 14px;
  font-weight: 720;
}

.error-copy h1 {
  margin: 0;
  color: #0d2850;
  font-size: clamp(34px, 4vw, 48px);
  font-weight: 760;
  line-height: 1.2;
}

.error-copy > p {
  max-width: 510px;
  margin: 16px 0 0;
  color: #5c708f;
  font-size: 16px;
  line-height: 1.75;
}

.error-actions {
  display: flex;
  gap: 14px;
  margin-top: 28px;
}

.error-button {
  display: inline-flex;
  min-width: 142px;
  min-height: 50px;
  align-items: center;
  justify-content: center;
  gap: 9px;
  padding: 0 20px;
  border: 1px solid transparent;
  border-radius: 8px;
  cursor: pointer;
  font: inherit;
  font-size: 15px;
  font-weight: 650;
  transition: box-shadow .18s ease, transform .18s ease, background-color .18s ease;
}

.error-button svg { width: 19px; height: 19px; }

.error-button-primary {
  color: #fffaf5;
  background: #b95118;
  box-shadow: 0 10px 24px rgb(185 81 24 / 19%);
}

.error-button-primary:hover { background: #a34311; box-shadow: 0 12px 28px rgb(185 81 24 / 25%); }

.error-button-secondary {
  border-color: #91b1df;
  color: #174f9e;
  background: rgb(255 255 255 / 72%);
}

.error-button-secondary:hover { background: #f7faff; }
.error-button:active { transform: translateY(1px); }
.error-button:focus-visible { outline: 3px solid rgb(185 81 24 / 22%); outline-offset: 3px; }

.error-detail {
  width: min(470px, 100%);
  margin-top: 22px;
  color: #687b96;
  font-size: 12px;
}

.error-detail summary {
  width: fit-content;
  cursor: pointer;
  color: #42658f;
  font-weight: 650;
}

.error-detail summary:focus-visible { outline: 2px solid rgb(185 81 24 / 26%); outline-offset: 3px; }

.error-detail p {
  max-height: 92px;
  margin: 10px 0 0;
  overflow: auto;
  padding: 10px 12px;
  border-left: 3px solid #d98a56;
  color: #4e6380;
  background: rgb(255 249 243 / 72%);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.recovery-note {
  padding: 20px 0 20px 22px;
  border-left: 1px solid rgb(105 145 203 / 34%);
}

.recovery-note strong {
  color: #19385f;
  font-size: 14px;
}

.recovery-note ol {
  display: grid;
  gap: 12px;
  margin: 14px 0 0;
  padding-left: 20px;
  color: #687b96;
  font-size: 13px;
  line-height: 1.6;
}

.recovery-note li::marker { color: #c66025; font-weight: 700; }

@media (max-width: 880px) {
  .system-error-page { grid-template-columns: minmax(220px, .75fr) minmax(360px, 1.25fr); }
  .recovery-note { display: none; }
}

@media (max-width: 660px) {
  .system-error-page {
    grid-template-columns: 1fr;
    gap: 22px;
    padding: 0 0 30px;
  }

  .error-status-block {
    min-height: 154px;
    justify-items: center;
    border-left: 0;
    border-bottom: 4px solid #d16b28;
    padding: 0 0 18px;
  }

  .error-code { font-size: 104px; }
  .error-icon { position: absolute; right: calc(50% - 98px); bottom: 10px; width: 44px; height: 44px; margin: 0; }
  .error-icon svg { width: 25px; height: 25px; }
  .error-copy { justify-items: center; text-align: center; }
  .error-copy h1 { font-size: 31px; }
  .error-copy > p { font-size: 14px; }
  .error-actions { display: grid; width: 100%; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 22px; }
  .error-button { min-width: 0; min-height: 47px; padding: 0 12px; font-size: 14px; }
  .error-detail { text-align: left; }
}

@media (max-width: 390px) {
  .error-actions { grid-template-columns: 1fr; }
}
</style>
