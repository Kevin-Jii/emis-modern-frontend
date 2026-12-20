<script setup lang="ts">
import { computed, onMounted, reactive, ref, type Component } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, type FormInstance, type FormRules } from 'element-plus';
import {
  ArrowDown,
  Connection,
  DataBoard,
  EditPen,
  FirstAidKit,
  Grid,
  Histogram,
  Key,
  Monitor,
  OfficeBuilding,
  Refresh,
  Right,
  SwitchButton,
} from '@element-plus/icons-vue';
import MedicalLoading from '@/components/MedicalLoading.vue';
import { ApiError } from '@/api/http';
import {
  fetchPortalMenus,
  fetchProjects,
  projectEntryUrl,
  type PortalMenuGroup,
  type Project,
} from '@/api/portal';
import { useAuthStore } from '@/stores/auth';

const router = useRouter();
const auth = useAuthStore();

const loading = ref(true);
const projects = ref<Project[]>([]);
const menuGroups = ref<PortalMenuGroup[]>([]);
const loadError = ref('');

/** 与服务端 portalProjectCards 相同的强调色与图标轮换。 */
const ACCENTS = ['#38d9e8', '#a78bfa', '#f1b866', '#63e6a3', '#f08baa', '#72a7ff'];
const ICONS: Component[] = [Monitor, FirstAidKit, OfficeBuilding, Grid, DataBoard, Connection];

const visibleProjects = computed(() => projects.value.filter((project) => project.enabled));
const greeting = computed(() => {
  const hour = new Date().getHours();
  if (hour < 6) return '夜深了';
  if (hour < 12) return '上午好';
  if (hour < 18) return '下午好';
  return '晚上好';
});

function entryUrl(project: Project): string {
  return projectEntryUrl(project, auth.accessToken);
}

function openProject(project: Project): void {
  const url = entryUrl(project);
  if (!url) {
    ElMessage.warning('该项目未配置可用的访问地址');
    return;
  }
  // 跳板：带 access_token/project_id/systemid 进入对应业务前端（新标签页保留工作台）。
  window.open(url, '_blank', 'noopener');
}

async function load(): Promise<void> {
  loading.value = true;
  loadError.value = '';
  try {
    // 先刷新身份（token 失效会在此抛 401 并清会话），再并行拉项目与菜单。
    await auth.refreshMe();
    const [projectList, menus] = await Promise.all([
      fetchProjects(),
      fetchPortalMenus().catch(() => {
        ElMessage.warning('平台菜单加载失败，可稍后刷新重试');
        return [] as PortalMenuGroup[];
      }),
    ]);
    projects.value = projectList;
    menuGroups.value = menus;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      await router.replace({ name: 'login', query: { redirect: '/' } });
      return;
    }
    loadError.value = error instanceof ApiError ? error.message : '工作台加载失败，请稍后重试';
  } finally {
    loading.value = false;
  }
}

onMounted(load);

/* ---------------- 个人资料 ---------------- */
const profileVisible = ref(false);
const profileSaving = ref(false);
const profileFormRef = ref<FormInstance | null>(null);
const profileForm = reactive({ realName: '', phonenumber: '', email: '' });

const profileRules: FormRules<typeof profileForm> = {
  realName: [
    { required: true, message: '姓名不能为空', trigger: 'blur' },
    { max: 100, message: '姓名不能超过100个字符', trigger: 'blur' },
  ],
  phonenumber: [
    {
      pattern: /^[+()\-\s\d]*$/,
      message: '手机号格式不正确',
      trigger: 'blur',
    },
    { max: 32, message: '手机号不能超过32个字符', trigger: 'blur' },
  ],
  email: [
    { type: 'email', message: '邮箱格式不正确', trigger: 'blur' },
    { max: 128, message: '邮箱不能超过128个字符', trigger: 'blur' },
  ],
};

function openProfile(): void {
  profileForm.realName = auth.user?.empName ?? '';
  profileForm.phonenumber = auth.user?.phonenumber ?? '';
  profileForm.email = auth.user?.email ?? '';
  profileVisible.value = true;
}

async function saveProfile(): Promise<void> {
  const valid = await profileFormRef.value?.validate().catch(() => false);
  if (!valid) return;
  profileSaving.value = true;
  try {
    await auth.updateProfile({
      realName: profileForm.realName.trim(),
      phonenumber: profileForm.phonenumber.trim(),
      email: profileForm.email.trim(),
    });
    profileVisible.value = false;
    ElMessage.success('个人信息已更新');
  } catch (error) {
    ElMessage.error(error instanceof ApiError ? error.message : '个人信息保存失败，请稍后重试');
  } finally {
    profileSaving.value = false;
  }
}

/* ---------------- 修改密码 ---------------- */
const passwordVisible = ref(false);
const passwordSaving = ref(false);
const passwordFormRef = ref<FormInstance | null>(null);
const passwordForm = reactive({ currentPassword: '', newPassword: '', confirmPassword: '' });

const passwordRules: FormRules<typeof passwordForm> = {
  currentPassword: [{ required: true, message: '请输入原密码', trigger: 'blur' }],
  newPassword: [
    { required: true, message: '请输入新密码', trigger: 'blur' },
    { min: 8, message: '新密码至少需要8个字符', trigger: 'blur' },
    {
      validator: (_rule, value: string, callback) => {
        if (new TextEncoder().encode(value).length > 72) {
          callback(new Error('密码不能超过72个字节'));
        } else if (value === passwordForm.currentPassword) {
          callback(new Error('新密码不能与原密码相同'));
        } else {
          callback();
        }
      },
      trigger: 'blur',
    },
  ],
  confirmPassword: [
    { required: true, message: '请再次输入新密码', trigger: 'blur' },
    {
      validator: (_rule, value: string, callback) =>
        value === passwordForm.newPassword
          ? callback()
          : callback(new Error('两次输入的新密码不一致')),
      trigger: 'blur',
    },
  ],
};

function openPassword(): void {
  passwordForm.currentPassword = '';
  passwordForm.newPassword = '';
  passwordForm.confirmPassword = '';
  passwordVisible.value = true;
}

async function savePassword(): Promise<void> {
  const valid = await passwordFormRef.value?.validate().catch(() => false);
  if (!valid) return;
  passwordSaving.value = true;
  try {
    await auth.changePassword({ ...passwordForm });
    passwordVisible.value = false;
    ElMessage.success('密码已修改，其他登录会话已退出');
  } catch (error) {
    ElMessage.error(error instanceof ApiError ? error.message : '密码修改失败，请稍后重试');
  } finally {
    passwordSaving.value = false;
  }
}

async function onLogout(): Promise<void> {
  await auth.logout();
  await router.replace({ name: 'login' });
}

function onUserCommand(command: string | number | object): void {
  if (command === 'profile') openProfile();
  else if (command === 'password') openPassword();
  else if (command === 'logout') void onLogout();
}
</script>

<template>
  <div class="dashboard">
    <header class="topbar">
      <div class="brand">
        <span class="brand-cross" aria-hidden="true"></span>
        <span class="brand-name">EMIS <em>/ IDENTITY</em></span>
      </div>
      <el-dropdown trigger="click" @command="onUserCommand">
        <button type="button" class="user-chip">
          <span class="avatar">{{ auth.initial }}</span>
          <span class="user-meta">
            <strong>{{ auth.displayName }}</strong>
            <small>{{ auth.user?.deptName || auth.user?.employeeNo || '' }}</small>
          </span>
          <el-icon><ArrowDown /></el-icon>
        </button>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item command="profile" :icon="EditPen">个人资料</el-dropdown-item>
            <el-dropdown-item command="password" :icon="Key">修改密码</el-dropdown-item>
            <el-dropdown-item command="logout" :icon="SwitchButton" divided>
              退出登录
            </el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </header>

    <main class="content">
      <section class="hero">
        <p class="eyebrow">UNIFIED WORKSPACE</p>
        <h1>{{ greeting }}，{{ auth.displayName }}</h1>
        <p class="hero-desc">
          {{ auth.user?.hospitalName || '选择要进入的项目，或从平台菜单管理用户、权限与字典。' }}
        </p>
      </section>

      <el-alert
        v-if="loadError"
        type="error"
        :title="loadError"
        show-icon
        :closable="false"
        class="load-error"
      >
        <template #default>
          <el-button size="small" :icon="Refresh" @click="load">重新加载</el-button>
        </template>
      </el-alert>

      <section>
        <div class="section-head">
          <h2>我的项目</h2>
          <span>{{ visibleProjects.length }} 个可进入项目</span>
        </div>
        <el-empty
          v-if="!loading && visibleProjects.length === 0 && !loadError"
          description="暂无可进入的项目，请联系管理员绑定院区并授权"
        />
        <div v-else class="project-grid">
          <button
            v-for="(project, index) in visibleProjects"
            :key="project.id"
            type="button"
            class="project-card"
            :disabled="!entryUrl(project)"
            @click="openProject(project)"
          >
            <span
              class="project-icon"
              :style="{ color: ACCENTS[index % ACCENTS.length], borderColor: ACCENTS[index % ACCENTS.length] }"
            >
              <el-icon :size="24"><component :is="ICONS[index % ICONS.length]" /></el-icon>
            </span>
            <span class="project-body">
              <strong>{{ project.name }}</strong>
              <small>{{ project.description || project.systemId || project.code }}</small>
            </span>
            <el-icon class="project-arrow"><Right /></el-icon>
          </button>
        </div>
      </section>

      <section v-if="menuGroups.length > 0" class="menus">
        <div class="section-head">
          <h2>平台管理</h2>
          <span>按当前账号权限显示</span>
        </div>
        <div class="menu-grid">
          <div v-for="group in menuGroups" :key="group.groupKey" class="menu-group">
            <h3><el-icon><Histogram /></el-icon>{{ group.groupName }}</h3>
            <ul>
              <li v-for="item in group.items" :key="item.menuId">
                <!-- 管理页面尚未迁入 identity-web，暂链回 platform 同源路径（/users、/roles 等）。 -->
                <a :href="item.path">
                  <span>{{ item.menuName }}</span>
                  <el-icon><Right /></el-icon>
                </a>
              </li>
            </ul>
          </div>
        </div>
      </section>
    </main>

    <el-dialog v-model="profileVisible" title="个人资料" width="440px" destroy-on-close>
      <el-form ref="profileFormRef" :model="profileForm" :rules="profileRules" label-position="top">
        <el-form-item label="工号">
          <el-input :model-value="auth.user?.employeeNo ?? ''" disabled />
        </el-form-item>
        <el-form-item label="姓名" prop="realName">
          <el-input v-model="profileForm.realName" placeholder="请输入姓名" />
        </el-form-item>
        <el-form-item label="手机号" prop="phonenumber">
          <el-input v-model="profileForm.phonenumber" placeholder="请输入手机号" />
        </el-form-item>
        <el-form-item label="邮箱" prop="email">
          <el-input v-model="profileForm.email" placeholder="请输入邮箱" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="profileVisible = false">取消</el-button>
        <el-button type="primary" :loading="profileSaving" @click="saveProfile">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="passwordVisible" title="修改密码" width="440px" destroy-on-close>
      <el-form
        ref="passwordFormRef"
        :model="passwordForm"
        :rules="passwordRules"
        label-position="top"
      >
        <el-form-item label="原密码" prop="currentPassword">
          <el-input
            v-model="passwordForm.currentPassword"
            type="password"
            autocomplete="current-password"
            show-password
          />
        </el-form-item>
        <el-form-item label="新密码" prop="newPassword">
          <el-input
            v-model="passwordForm.newPassword"
            type="password"
            autocomplete="new-password"
            placeholder="至少8个字符"
            show-password
          />
        </el-form-item>
        <el-form-item label="确认新密码" prop="confirmPassword">
          <el-input
            v-model="passwordForm.confirmPassword"
            type="password"
            autocomplete="new-password"
            show-password
            @keyup.enter="savePassword"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="passwordVisible = false">取消</el-button>
        <el-button type="primary" :loading="passwordSaving" @click="savePassword">
          确认修改
        </el-button>
      </template>
    </el-dialog>

    <MedicalLoading :visible="loading" :texts="['正在加载工作台…', '正在同步项目入口…']" />
  </div>
</template>

<style scoped>
.dashboard {
  min-height: 100vh;
  background:
    radial-gradient(ellipse 70% 45% at 50% -5%, rgba(20, 184, 166, 0.14), transparent 65%),
    #eef3f9;
}
.topbar {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 32px;
  color: #e6f6ff;
  background: linear-gradient(90deg, #071527, #0c1b32 55%, #0a2438);
  box-shadow: 0 6px 24px rgba(12, 27, 50, 0.25);
}
.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  font-weight: 700;
  letter-spacing: 0.16em;
}
.brand-name em {
  font-style: normal;
  color: #5eead4;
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
.user-chip {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 12px 6px 6px;
  border: 1px solid rgba(56, 217, 232, 0.35);
  border-radius: 999px;
  background: rgba(56, 217, 232, 0.08);
  color: #e6f6ff;
  cursor: pointer;
}
.avatar {
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: linear-gradient(135deg, #2f7fe0, #14b8a6);
  font-weight: 700;
}
.user-meta {
  display: grid;
  text-align: left;
  line-height: 1.25;
}
.user-meta small {
  color: rgba(148, 197, 255, 0.85);
  font-size: 12px;
}
.content {
  max-width: 1180px;
  margin: 0 auto;
  padding: 40px 32px 64px;
}
.hero {
  margin-bottom: 34px;
}
.eyebrow {
  margin: 0 0 10px;
  font-size: 12px;
  letter-spacing: 0.32em;
  color: #2f7fe0;
}
.hero h1 {
  margin: 0;
  font-size: clamp(26px, 3.4vw, 38px);
  color: #0c1b32;
}
.hero-desc {
  margin: 12px 0 0;
  color: #5b718c;
}
.load-error {
  margin-bottom: 24px;
}
.section-head {
  display: flex;
  align-items: baseline;
  gap: 14px;
  margin-bottom: 16px;
}
.section-head h2 {
  margin: 0;
  font-size: 19px;
  color: #0c1b32;
}
.section-head span {
  font-size: 13px;
  color: #93a7bd;
}
.project-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 16px;
}
.project-card {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 22px;
  border: 1px solid #dde7f2;
  border-radius: 16px;
  background: #fff;
  text-align: left;
  cursor: pointer;
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease,
    border-color 0.2s ease;
}
.project-card:hover:not(:disabled) {
  transform: translateY(-3px);
  border-color: rgba(47, 127, 224, 0.45);
  box-shadow: 0 16px 36px rgba(12, 27, 50, 0.12);
}
.project-card:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.project-icon {
  flex: none;
  width: 52px;
  height: 52px;
  display: grid;
  place-items: center;
  border: 1px solid;
  border-radius: 14px;
  background: #0c1b32;
}
.project-body {
  flex: 1;
  display: grid;
  gap: 5px;
  min-width: 0;
}
.project-body strong {
  font-size: 16px;
  color: #0c1b32;
}
.project-body small {
  color: #5b718c;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.project-arrow {
  color: #b7c8da;
}
.menus {
  margin-top: 44px;
}
.menu-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 16px;
}
.menu-group {
  padding: 20px 22px;
  border: 1px solid #dde7f2;
  border-radius: 16px;
  background: #fff;
}
.menu-group h3 {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 12px;
  font-size: 15px;
  color: #0c1b32;
}
.menu-group h3 .el-icon {
  color: #14b8a6;
}
.menu-group ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
.menu-group a {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 9px 10px;
  border-radius: 9px;
  color: #33506e;
  text-decoration: none;
  transition:
    background 0.15s ease,
    color 0.15s ease;
}
.menu-group a:hover {
  background: #eef6ff;
  color: #2f7fe0;
}
.menu-group a .el-icon {
  color: #c3d3e4;
}

@media (max-width: 720px) {
  .topbar {
    padding: 12px 16px;
  }
  .content {
    padding: 28px 16px 48px;
  }
  .user-meta {
    display: none;
  }
}
</style>
