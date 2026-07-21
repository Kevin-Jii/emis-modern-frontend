<script setup lang="ts">
import {Back, Lock, SwitchButton, UserFilled} from '@element-plus/icons-vue';
import StatusPageFrame from './StatusPageFrame.vue';

defineProps<{
  path: string;
  userName: string;
}>();

const emit = defineEmits<{home: []; back: []; switchAccount: []}>();
</script>

<template>
  <StatusPageFrame page-label="403 暂无访问权限" @home="emit('home')">
    <section class="forbidden-page" aria-labelledby="forbidden-title">
      <div class="forbidden-visual" aria-hidden="true">
        <span class="forbidden-code">403</span>
        <span class="forbidden-lock"><Lock /></span>
      </div>

      <div class="forbidden-content">
        <div class="forbidden-heading">
          <span class="forbidden-label"><Lock aria-hidden="true" /> 访问受限</span>
          <h1 id="forbidden-title">暂无访问权限</h1>
          <p>当前账号未获得该页面的访问授权，请联系系统管理员开通权限。</p>
        </div>

        <dl class="permission-summary">
          <div>
            <dt><UserFilled aria-hidden="true" /> 当前账号</dt>
            <dd>{{ userName }}</dd>
          </div>
          <div>
            <dt><Lock aria-hidden="true" /> 受限页面</dt>
            <dd :title="path">{{ path }}</dd>
          </div>
        </dl>

        <div class="forbidden-actions">
          <button class="forbidden-button forbidden-button-primary" type="button" @click="emit('switchAccount')">
            <SwitchButton aria-hidden="true" />
            <span>切换账号</span>
          </button>
          <button class="forbidden-button forbidden-button-secondary" type="button" @click="emit('back')">
            <Back aria-hidden="true" />
            <span>返回上一页</span>
          </button>
        </div>
      </div>
    </section>
  </StatusPageFrame>
</template>

<style scoped>
.forbidden-page {
  display: grid;
  width: min(960px, 100%);
  grid-template-columns: minmax(280px, .9fr) minmax(390px, 1.1fr);
  align-items: center;
  gap: clamp(48px, 7vw, 96px);
  padding: 24px 0 52px;
}

.forbidden-visual {
  position: relative;
  display: grid;
  min-height: 270px;
  place-items: center;
}

.forbidden-code {
  color: rgb(43 103 214 / 12%);
  font-size: clamp(124px, 13vw, 182px);
  font-weight: 820;
  letter-spacing: 0;
  line-height: 1;
  text-shadow: 0 14px 36px rgb(36 102 210 / 8%);
  writing-mode: vertical-rl;
}

.forbidden-lock {
  position: absolute;
  display: grid;
  width: 132px;
  height: 132px;
  place-items: center;
  border: 1px solid rgb(37 102 213 / 22%);
  border-radius: 50%;
  color: #1f65d8;
  background: rgb(247 251 255 / 86%);
  box-shadow: inset 0 0 0 12px rgb(222 235 255 / 52%), 0 22px 54px rgb(31 93 190 / 17%);
}

.forbidden-lock svg { width: 56px; height: 56px; }

.forbidden-content {
  display: grid;
  gap: 26px;
}

.forbidden-heading { display: grid; gap: 12px; }

.forbidden-label {
  display: inline-flex;
  width: fit-content;
  align-items: center;
  gap: 7px;
  color: #225fbf;
  font-size: 14px;
  font-weight: 700;
}

.forbidden-label svg { width: 17px; height: 17px; }

.forbidden-heading h1 {
  margin: 0;
  color: #0d2850;
  font-size: clamp(34px, 4vw, 48px);
  font-weight: 760;
  line-height: 1.2;
}

.forbidden-heading p {
  max-width: 500px;
  margin: 0;
  color: #5c708f;
  font-size: 16px;
  line-height: 1.75;
}

.permission-summary {
  display: grid;
  margin: 0;
  overflow: hidden;
  border: 1px solid rgb(117 157 217 / 32%);
  border-radius: 8px;
  background: rgb(255 255 255 / 70%);
  box-shadow: 0 12px 36px rgb(60 100 161 / 9%);
}

.permission-summary > div {
  display: grid;
  min-width: 0;
  grid-template-columns: 116px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  padding: 14px 18px;
}

.permission-summary > div + div { border-top: 1px solid rgb(117 157 217 / 20%); }

.permission-summary dt {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: #71829a;
  font-size: 13px;
}

.permission-summary dt svg { width: 16px; height: 16px; color: #286bd8; }

.permission-summary dd {
  min-width: 0;
  margin: 0;
  overflow: hidden;
  color: #19385f;
  font-size: 13px;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.forbidden-actions {
  display: flex;
  gap: 14px;
}

.forbidden-button {
  display: inline-flex;
  min-width: 148px;
  min-height: 50px;
  align-items: center;
  justify-content: center;
  gap: 9px;
  padding: 0 22px;
  border: 1px solid transparent;
  border-radius: 8px;
  cursor: pointer;
  font: inherit;
  font-size: 15px;
  font-weight: 650;
  transition: box-shadow .18s ease, transform .18s ease, background-color .18s ease;
}

.forbidden-button svg { width: 19px; height: 19px; }

.forbidden-button-primary {
  color: #f8fbff;
  background: #155fcf;
  box-shadow: 0 10px 24px rgb(21 95 207 / 20%);
}

.forbidden-button-primary:hover { background: #0d50b5; box-shadow: 0 12px 28px rgb(21 95 207 / 26%); }

.forbidden-button-secondary {
  border-color: #9ab9e7;
  color: #1559be;
  background: rgb(255 255 255 / 70%);
}

.forbidden-button-secondary:hover { background: #f7faff; }
.forbidden-button:active { transform: translateY(1px); }
.forbidden-button:focus-visible { outline: 3px solid rgb(21 95 207 / 24%); outline-offset: 3px; }

@media (max-width: 760px) {
  .forbidden-page {
    grid-template-columns: 1fr;
    gap: 12px;
    padding: 0 0 28px;
  }

  .forbidden-visual { min-height: 164px; }
  .forbidden-code { font-size: 112px; writing-mode: horizontal-tb; }
  .forbidden-lock { width: 90px; height: 90px; box-shadow: inset 0 0 0 8px rgb(222 235 255 / 52%), 0 16px 38px rgb(31 93 190 / 15%); }
  .forbidden-lock svg { width: 38px; height: 38px; }
  .forbidden-content { gap: 20px; text-align: center; }
  .forbidden-heading { justify-items: center; }
  .forbidden-heading h1 { font-size: 31px; }
  .forbidden-heading p { font-size: 14px; }
  .permission-summary { text-align: left; }
  .permission-summary > div { grid-template-columns: 102px minmax(0, 1fr); padding: 12px 14px; }
  .forbidden-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .forbidden-button { min-width: 0; min-height: 47px; padding: 0 12px; font-size: 14px; }
}

@media (max-width: 390px) {
  .forbidden-actions { grid-template-columns: 1fr; }
}
</style>
