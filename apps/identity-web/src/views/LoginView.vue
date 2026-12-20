<script setup lang="ts">
import { reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, type FormInstance, type FormRules } from 'element-plus';
import { Lock, User } from '@element-plus/icons-vue';
import MedicalLoading from '@/components/MedicalLoading.vue';
import SliderVerify from '@/components/SliderVerify.vue';
import { ApiError } from '@/api/http';
import { useAuthStore } from '@/stores/auth';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const formRef = ref<FormInstance | null>(null);
const sliderRef = ref<{ reset: () => void } | null>(null);
const submitting = ref(false);
const errorMessage = ref('');

const form = reactive({
  employeeNo: '',
  password: '',
  sliderVerification: '0',
});

const rules: FormRules<typeof form> = {
  employeeNo: [{ required: true, message: '请输入工号', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
  sliderVerification: [
    {
      validator: (_rule, value: string, callback) =>
        value === '100' ? callback() : callback(new Error('请先完成滑动验证')),
      trigger: 'change',
    },
  ],
};

async function onSubmit(): Promise<void> {
  if (submitting.value) return;
  errorMessage.value = '';
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return;

  submitting.value = true;
  try {
    await auth.login({
      employeeNo: form.employeeNo.trim(),
      password: form.password,
      sliderVerification: form.sliderVerification,
    });
    ElMessage.success(`欢迎回来，${auth.displayName}`);
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/';
    await router.replace(redirect.startsWith('/') ? redirect : '/');
  } catch (error) {
    errorMessage.value =
      error instanceof ApiError ? error.message : '登录失败，请稍后重试';
    // 失败后滑块回起点，强制重新验证（与页面登录行为一致）。
    sliderRef.value?.reset();
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="login-page">
    <section class="brand-panel">
      <div class="brand-mark">
        <span class="brand-cross" aria-hidden="true"></span>
        <span>EMIS / IDENTITY</span>
      </div>
      <div class="brand-copy">
        <p class="eyebrow">UNIFIED ACCESS CONTROL</p>
        <h1>一处身份，<br /><em>连接所有项目。</em></h1>
        <p class="brand-desc">统一管理用户、项目入口与权限边界，让每一次访问都有清晰的归属。</p>
        <svg class="brand-ecg" viewBox="0 0 420 72" aria-hidden="true">
          <path
            d="M0 36 H70 L86 36 L98 14 L112 58 L124 36 H190 L204 36 L216 6 L232 66 L244 36 H310 L324 36 L336 18 L350 54 L362 36 H420"
          />
        </svg>
      </div>
      <div class="brand-foot"><span>EMIS 主身份认证平台</span><span>v0.1.0</span></div>
    </section>

    <section class="form-panel">
      <div class="login-card">
        <p class="eyebrow eyebrow-dark">WELCOME BACK</p>
        <h2>登录认证平台</h2>
        <p class="subtitle">使用工号继续</p>

        <el-alert
          v-if="errorMessage"
          class="login-error"
          type="error"
          :title="errorMessage"
          show-icon
          :closable="false"
        />

        <el-form
          ref="formRef"
          :model="form"
          :rules="rules"
          label-position="top"
          size="large"
          @submit.prevent="onSubmit"
        >
          <el-form-item label="工号" prop="employeeNo">
            <el-input
              v-model="form.employeeNo"
              placeholder="请输入工号"
              autocomplete="username"
              :prefix-icon="User"
              clearable
            />
          </el-form-item>
          <el-form-item label="密码" prop="password">
            <el-input
              v-model="form.password"
              type="password"
              placeholder="请输入密码"
              autocomplete="current-password"
              :prefix-icon="Lock"
              show-password
              @keyup.enter="onSubmit"
            />
          </el-form-item>
          <el-form-item label="安全验证" prop="sliderVerification">
            <SliderVerify
              ref="sliderRef"
              v-model="form.sliderVerification"
              :disabled="submitting"
              class="slider"
            />
          </el-form-item>
          <el-button
            class="submit-button"
            type="primary"
            native-type="submit"
            :loading="submitting"
          >
            登录平台
          </el-button>
        </el-form>

        <p class="login-note">统一身份认证 · 安全访问受控项目</p>
      </div>
    </section>

    <MedicalLoading :visible="submitting" :texts="['正在验证身份…', '正在建立安全会话…']" />
  </div>
</template>

<style scoped>
.login-page {
  min-height: 100vh;
  display: grid;
  grid-template-columns: minmax(360px, 46%) 1fr;
  background: #eef3f9;
}

/* 左侧深海军蓝品牌区 */
.brand-panel {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 40px 48px;
  overflow: hidden;
  color: #e6f6ff;
  background:
    radial-gradient(ellipse 80% 60% at 30% 35%, rgba(20, 184, 166, 0.24), transparent 65%),
    radial-gradient(ellipse 60% 50% at 85% 90%, rgba(47, 127, 224, 0.22), transparent 70%),
    linear-gradient(160deg, #071527 0%, #0c1b32 55%, #0a2438 100%);
}
.brand-panel::before {
  content: '';
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(56, 217, 232, 0.06) 1px, transparent 1px),
    linear-gradient(90deg, rgba(56, 217, 232, 0.06) 1px, transparent 1px);
  background-size: 44px 44px;
  mask-image: radial-gradient(ellipse 80% 70% at 40% 45%, #000 25%, transparent 80%);
  -webkit-mask-image: radial-gradient(ellipse 80% 70% at 40% 45%, #000 25%, transparent 80%);
}
.brand-mark,
.brand-copy,
.brand-foot {
  position: relative;
  z-index: 1;
}
.brand-mark {
  display: flex;
  align-items: center;
  gap: 12px;
  font-weight: 700;
  letter-spacing: 0.18em;
  font-size: 14px;
}
.brand-cross {
  position: relative;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: radial-gradient(circle at 35% 30%, rgba(56, 217, 232, 0.4), rgba(13, 60, 84, 0.9) 70%);
  box-shadow: 0 0 0 1px rgba(56, 217, 232, 0.45), 0 0 18px rgba(20, 184, 166, 0.4);
}
.brand-cross::before,
.brand-cross::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  background: linear-gradient(180deg, #a7f3ea, #2dd4bf);
  border-radius: 2px;
  transform: translate(-50%, -50%);
}
.brand-cross::before {
  width: 6px;
  height: 16px;
}
.brand-cross::after {
  width: 16px;
  height: 6px;
}
.eyebrow {
  margin: 0 0 14px;
  font-size: 12px;
  letter-spacing: 0.32em;
  color: rgba(148, 197, 255, 0.85);
}
.brand-copy h1 {
  margin: 0;
  font-size: clamp(34px, 4vw, 52px);
  line-height: 1.18;
  font-weight: 700;
}
.brand-copy h1 em {
  font-style: normal;
  color: #5eead4;
}
.brand-desc {
  margin: 20px 0 0;
  max-width: 420px;
  line-height: 1.8;
  color: rgba(230, 246, 255, 0.78);
}
.brand-ecg {
  margin-top: 36px;
  width: min(420px, 100%);
  height: 56px;
  overflow: visible;
}
.brand-ecg path {
  fill: none;
  stroke: rgba(56, 217, 232, 0.55);
  stroke-width: 2.5;
  stroke-linejoin: round;
  stroke-linecap: round;
  filter: drop-shadow(0 0 6px rgba(45, 212, 191, 0.7));
}
.brand-foot {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  letter-spacing: 0.14em;
  color: rgba(148, 197, 255, 0.7);
}

/* 右侧悬浮卡片 */
.form-panel {
  display: grid;
  place-items: center;
  padding: 32px 24px;
}
.login-card {
  width: min(420px, 100%);
  padding: 40px 40px 30px;
  border-radius: 18px;
  background: #fff;
  box-shadow:
    0 24px 60px rgba(12, 27, 50, 0.14),
    0 2px 8px rgba(12, 27, 50, 0.06);
}
.eyebrow-dark {
  color: #2f7fe0;
  margin-bottom: 8px;
}
.login-card h2 {
  margin: 0;
  font-size: 26px;
  color: #0c1b32;
}
.subtitle {
  margin: 8px 0 26px;
  color: #5b718c;
  font-size: 14px;
}
.login-error {
  margin-bottom: 18px;
}
.slider {
  width: 100%;
}
.submit-button {
  width: 100%;
  height: 46px;
  margin-top: 6px;
  font-size: 15px;
  letter-spacing: 0.2em;
  background: linear-gradient(90deg, #2f7fe0, #14b8a6);
  border: none;
}
.login-note {
  margin: 22px 0 0;
  text-align: center;
  font-size: 12px;
  letter-spacing: 0.14em;
  color: #93a7bd;
}

@media (max-width: 860px) {
  .login-page {
    grid-template-columns: 1fr;
  }
  .brand-panel {
    padding: 28px 24px 8px;
  }
  .brand-copy {
    margin: 28px 0 8px;
  }
  .brand-ecg,
  .brand-foot {
    display: none;
  }
  .form-panel {
    align-items: start;
    padding-top: 20px;
  }
  .login-card {
    padding: 30px 24px 24px;
  }
}
</style>
