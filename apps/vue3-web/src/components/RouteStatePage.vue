<script setup lang="ts">
import {Back, FirstAidKit, HomeFilled} from '@element-plus/icons-vue';
import StatusPageFrame from './status/StatusPageFrame.vue';

defineProps<{
  path: string;
}>();

const emit = defineEmits<{home: []; back: []}>();
</script>

<template>
  <StatusPageFrame page-label="404 页面未找到" @home="emit('home')">
    <section class="not-found-page" aria-labelledby="not-found-title">
      <div class="not-found-code" aria-hidden="true">
        <span>4</span>
        <span class="not-found-zero">
          <span>0</span>
          <FirstAidKit />
        </span>
        <span>4</span>
      </div>

      <div class="not-found-copy">
        <h1 id="not-found-title">页面未找到</h1>
        <p>抱歉，您访问的页面不存在或已被移除</p>
        <p>请检查链接是否正确，或返回系统首页继续操作</p>
      </div>

      <div class="not-found-actions">
        <button class="status-button status-button-primary" type="button" @click="emit('home')">
          <HomeFilled aria-hidden="true" />
          <span>返回首页</span>
        </button>
        <button class="status-button status-button-secondary" type="button" @click="emit('back')">
          <Back aria-hidden="true" />
          <span>返回上一页</span>
        </button>
      </div>

      <div class="not-found-context" aria-label="未找到的页面地址">
        <span>访问地址</span>
        <code>{{ path }}</code>
      </div>
    </section>
  </StatusPageFrame>
</template>

<style scoped>
.not-found-page {
  display: grid;
  width: min(840px, 100%);
  justify-items: center;
  text-align: center;
  transform: translateY(-8px);
}

.not-found-code {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #2c6ff0;
  filter: drop-shadow(0 10px 6px rgb(34 96 198 / 16%));
  font-size: clamp(116px, 13vw, 174px);
  font-weight: 820;
  letter-spacing: 0;
  line-height: .82;
}

.not-found-code > span { display: block; }

.not-found-zero {
  position: relative;
  display: grid !important;
  place-items: center;
}

.not-found-zero > span {
  background: linear-gradient(180deg, #79a9ff 0%, #2468ed 82%);
  background-clip: text;
  color: transparent;
  -webkit-background-clip: text;
}

.not-found-code > span:first-child,
.not-found-code > span:last-child {
  background: linear-gradient(180deg, #81adfa 0%, #2468ed 82%);
  background-clip: text;
  color: transparent;
  -webkit-background-clip: text;
}

.not-found-zero svg {
  position: absolute;
  width: clamp(28px, 3.2vw, 44px);
  height: clamp(28px, 3.2vw, 44px);
  color: #3d7cf0;
  filter: drop-shadow(0 3px 7px rgb(27 91 192 / 20%));
}

.not-found-copy { margin-top: 28px; }

.not-found-copy h1 {
  margin: 0 0 20px;
  color: #0d2850;
  font-size: clamp(32px, 3vw, 42px);
  font-weight: 760;
  line-height: 1.2;
}

.not-found-copy p {
  margin: 0;
  color: #60718b;
  font-size: 17px;
  line-height: 1.8;
}

.not-found-actions {
  display: grid;
  width: min(250px, 100%);
  gap: 16px;
  margin-top: 26px;
}

.status-button {
  display: inline-flex;
  width: 100%;
  min-height: 52px;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 0 24px;
  border: 1px solid transparent;
  border-radius: 8px;
  cursor: pointer;
  font: inherit;
  font-size: 17px;
  font-weight: 650;
  line-height: 1;
  transition: box-shadow .18s ease, transform .18s ease, background-color .18s ease;
}

.status-button svg { width: 21px; height: 21px; }

.status-button-primary {
  color: #f8fbff;
  background: #1e67e8;
  box-shadow: 0 10px 24px rgb(30 103 232 / 20%);
}

.status-button-primary:hover { background: #155bd2; box-shadow: 0 12px 28px rgb(30 103 232 / 27%); }

.status-button-secondary {
  border-color: #a8c4ef;
  color: #155fdc;
  background: rgb(255 255 255 / 72%);
}

.status-button-secondary:hover { background: #f7faff; }
.status-button:active { transform: translateY(1px); }
.status-button:focus-visible { outline: 3px solid rgb(30 103 232 / 25%); outline-offset: 3px; }

.not-found-context {
  display: flex;
  max-width: min(620px, 100%);
  align-items: center;
  gap: 10px;
  margin-top: 24px;
  color: #7a8ca6;
  font-size: 12px;
}

.not-found-context span { flex: 0 0 auto; }

.not-found-context code {
  overflow: hidden;
  color: #5d7393;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 760px) {
  .not-found-page { transform: none; }
  .not-found-code { font-size: clamp(94px, 34vw, 132px); }
  .not-found-copy { margin-top: 22px; }
  .not-found-copy h1 { margin-bottom: 14px; font-size: 30px; }
  .not-found-copy p { font-size: 14px; line-height: 1.7; }
  .not-found-actions { width: min(280px, 100%); gap: 12px; margin-top: 22px; }
  .status-button { min-height: 48px; font-size: 15px; }
  .not-found-context { justify-content: center; margin-top: 18px; }
}
</style>
