<script setup lang="ts">
import {Tools} from '@element-plus/icons-vue';
</script>

<template>
  <section class="unavailable-page" role="status" aria-labelledby="unavailable-title">
    <span class="unavailable-icon" aria-hidden="true"><Tools /></span>
    <div class="unavailable-copy">
      <span class="unavailable-label">功能建设中</span>
      <h1 id="unavailable-title">该页面尚未发布</h1>
      <p>菜单入口已经配置，业务功能仍在接入中，请等待后续版本开放。</p>
    </div>
  </section>
</template>

<style scoped>
.unavailable-page {
  display: flex;
  min-height: 420px;
  align-items: center;
  justify-content: center;
  gap: 22px;
  padding: 36px;
  color: #71808e;
  background: linear-gradient(90deg, rgb(255 249 239 / 66%), rgb(247 249 252 / 42%));
}

.unavailable-icon {
  display: grid;
  width: 76px;
  height: 76px;
  flex: 0 0 76px;
  place-items: center;
  border: 1px solid #efd3a6;
  border-radius: 8px;
  color: #a96112;
  background: #fff8eb;
  box-shadow: 0 10px 26px rgb(157 101 33 / 10%);
}

.unavailable-icon svg { width: 35px; height: 35px; }

.unavailable-copy {
  display: grid;
  max-width: 500px;
  gap: 7px;
}

.unavailable-label {
  color: #a96112;
  font-size: 12px;
  font-weight: 700;
}

.unavailable-copy h1 {
  margin: 0;
  color: #2d3c49;
  font-size: 21px;
  font-weight: 700;
  line-height: 1.3;
}

.unavailable-copy p {
  margin: 0;
  color: #71808e;
  font-size: 13px;
  line-height: 1.7;
}

@media (max-width: 560px) {
  .unavailable-page {
    min-height: 360px;
    flex-direction: column;
    align-items: flex-start;
    gap: 18px;
    padding: 28px 24px;
  }
}
</style>
