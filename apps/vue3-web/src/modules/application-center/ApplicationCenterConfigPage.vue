<script setup lang="ts">
import {onMounted} from 'vue';
import {
  Delete,
  Edit,
  Folder,
  Plus,
  Rank,
  Refresh
} from '@element-plus/icons-vue';
import {
  ElButton,
  ElCheckbox,
  ElCheckboxGroup,
  ElColorPicker,
  ElEmpty,
  ElForm,
  ElFormItem,
  ElInput,
  ElInputNumber,
  ElOption,
  ElSegmented,
  ElSelect,
  ElSwitch,
  ElTable,
  ElTableColumn,
  ElTag,
  ElTooltip
} from 'element-plus';
import {EmisDialog, EmisLoadingOverlay} from '@emis/ui-vue';
import {
  applicationComponentOptions,
  applicationIcon,
  applicationIconOptions
} from '../../application-registry';
import {externalMenuConfigured, externalMenuParameterSourceOptions, isExternalMenuComponent} from './external-menu';
import {useApplicationCatalog} from './composables/useApplicationCatalog';
import {useApplicationEditor} from './composables/useApplicationEditor';
import {useMenuEditor} from './composables/useMenuEditor';
import {useMenuDrag} from './composables/useMenuDrag';
import {menuLayoutOptions, normalizeMenuLayout} from '../../menu-layout';

const props = defineProps<{
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
}>();

const {
  loadingScope, context, applications, selectedApplicationId, loading, saving,
  expandedDirectoryIds, selectedApplication, selectedMenus, directoryOptions,
  selectedExpandedDirectoryIds, selectedMenuTree, loadConfigurations,
  menuRowKey, handleDirectoryExpand, nextApplicationOrder, nextMenuOrder
} = useApplicationCatalog(props);

const {
  applicationDialogVisible, applicationDialogMode, applicationForm,
  openCreateApplication, openEditApplication, saveApplication, removeApplication
} = useApplicationEditor({context, selectedApplicationId, saving, loadConfigurations, nextApplicationOrder});

const {
  menuDialogVisible, menuDialogMode, menuNodeType, menuEntryType,
  externalTargetUrl, externalParameters, menuForm, customButtonPermissions,
  menuNodeTypeOptions, menuEntryTypeOptions, fixedPermissionOptions,
  selectedFixedPermissions, permissionMaskBinary,
  openCreateMenu, openEditMenu, changeMenuNodeType, changeParentDirectory,
  selectComponent, changeMenuEntryType, addButtonPermission, removeButtonPermission,
  normalizeButtonPermissionCode, addExternalParameter, removeExternalParameter,
  changeExternalParameterSource, menuPathLabel, menuComponentLabel, menuParentLabel,
  permissionSummary, saveMenu, removeMenu
} = useMenuEditor({context, saving, selectedApplication, selectedMenus, directoryOptions, loadConfigurations, nextMenuOrder});

const {
  menuReordering, draggingMenu, dragTargetPlacement,
  startMenuDrag, clearMenuDragState, handleMenuDragOver, handleMenuDrop,
  handleRootDragOver, handleRootDrop, menuDropClass
} = useMenuDrag({context, selectedApplication, selectedMenus, expandedDirectoryIds, loadConfigurations});

onMounted(() => void loadConfigurations(false));
</script>

<template>
  <section class="application-config-page">
    <EmisLoadingOverlay mode="local" :scope="loadingScope" />
    <header class="config-toolbar">
      <div>
        <h1>应用配置</h1>
        <span>{{ applications.length }} 个应用</span>
      </div>
      <div class="toolbar-actions">
        <ElTooltip content="刷新配置" placement="bottom">
          <ElButton :icon="Refresh" circle :loading="loading" aria-label="刷新配置" @click="loadConfigurations()" />
        </ElTooltip>
        <ElButton type="primary" :icon="Plus" @click="openCreateApplication">新增应用</ElButton>
      </div>
    </header>

    <div class="config-workspace">
      <aside class="application-list" aria-label="应用列表">
        <button
          v-for="application in applications"
          :key="application.applicationId"
          type="button"
          class="application-list-item"
          :class="{active: application.applicationId === selectedApplicationId}"
          @click="selectedApplicationId = application.applicationId"
        >
          <span class="list-app-icon" :style="{color: application.color, background: application.softColor}">
            <component :is="applicationIcon(application.iconKey)" />
          </span>
          <span class="list-app-copy">
            <strong>{{ application.name }}</strong>
            <small>{{ application.menus.length }} 个菜单</small>
          </span>
          <ElTag size="small" :type="application.enabled ? 'success' : 'info'" effect="plain">
            {{ application.enabled ? '启用' : '停用' }}
          </ElTag>
        </button>
        <ElEmpty v-if="!loading && !applications.length" description="暂无应用" :image-size="72" />
      </aside>

      <main class="menu-config">
        <template v-if="selectedApplication">
          <header class="menu-config-heading">
            <div>
              <span class="heading-icon" :style="{color: selectedApplication.color, background: selectedApplication.softColor}">
                <component :is="applicationIcon(selectedApplication.iconKey)" />
              </span>
              <span>
                <strong>{{ selectedApplication.name }}</strong>
                <small>{{ selectedApplication.applicationKey }}</small>
              </span>
            </div>
            <div class="heading-actions">
              <ElButton :icon="Edit" @click="openEditApplication(selectedApplication)">编辑应用</ElButton>
              <ElButton :icon="Delete" type="danger" plain @click="removeApplication(selectedApplication)">删除</ElButton>
              <ElButton :icon="Plus" type="primary" @click="openCreateMenu">新增菜单</ElButton>
            </div>
          </header>

          <div class="menu-table-region">
            <div
              v-if="draggingMenu?.nodeType === 'PAGE'"
              class="root-menu-drop-zone"
              :class="{active: dragTargetPlacement === 'root'}"
              role="button"
              tabindex="-1"
              @dragover="handleRootDragOver"
              @drop="handleRootDrop"
            >
              <Rank aria-hidden="true" />
              <span>移出目录，放到根级菜单末尾</span>
            </div>
            <ElTable
              :data="selectedMenuTree"
              :row-key="menuRowKey"
              height="100%"
              empty-text="暂无菜单配置"
              :tree-props="{children: 'children'}"
              :expand-row-keys="selectedExpandedDirectoryIds"
              @expand-change="handleDirectoryExpand"
            >
            <ElTableColumn label="菜单" min-width="220">
              <template #default="{row}">
                <div
                  class="menu-row-drop-target"
                  :class="menuDropClass(row)"
                  @dragover="handleMenuDragOver($event, row)"
                  @drop="handleMenuDrop($event, row)"
                >
                  <ElTooltip content="拖拽移动菜单" placement="top">
                    <button
                      type="button"
                      class="menu-drag-handle"
                      :disabled="menuReordering"
                      draggable="true"
                      :aria-label="`拖拽移动${row.title}`"
                      @dragstart.stop="startMenuDrag($event, row)"
                      @dragend="clearMenuDragState"
                    ><Rank /></button>
                  </ElTooltip>
                  <span class="menu-name-cell">
                    <component :is="row.nodeType === 'DIRECTORY' ? Folder : applicationIcon(row.iconKey)" />
                    <span><strong>{{ row.title }}</strong><small>{{ row.menuKey }}</small></span>
                  </span>
                </div>
              </template>
            </ElTableColumn>
            <ElTableColumn label="节点类型" width="96">
              <template #default="{row}"><ElTag size="small" :type="row.nodeType === 'DIRECTORY' ? 'info' : 'primary'" effect="plain">{{ row.nodeType === 'DIRECTORY' ? '目录' : '页面' }}</ElTag></template>
            </ElTableColumn>
            <ElTableColumn label="业务分组" min-width="120" show-overflow-tooltip>
              <template #default="{row}">{{ menuParentLabel(row) }}</template>
            </ElTableColumn>
            <ElTableColumn label="路由 / 目标地址" min-width="240" show-overflow-tooltip>
              <template #default="{row}">{{ menuPathLabel(row) }}</template>
            </ElTableColumn>
            <ElTableColumn label="页面类型" min-width="170" show-overflow-tooltip>
              <template #default="{row}">{{ menuComponentLabel(row) }}</template>
            </ElTableColumn>
            <ElTableColumn prop="permissionModule" label="权限模块" min-width="190" show-overflow-tooltip />
            <ElTableColumn label="按钮权限" min-width="150" show-overflow-tooltip>
              <template #default="{row}">{{ permissionSummary(row) }}</template>
            </ElTableColumn>
            <ElTableColumn prop="orderNum" label="排序" width="76" />
            <ElTableColumn label="入口类型" width="104">
              <template #default="{row}">
                <ElTag v-if="row.nodeType === 'DIRECTORY'" size="small" type="info" effect="plain">目录入口</ElTag>
                <ElTag
                  v-else-if="isExternalMenuComponent(row.componentKey)"
                  size="small"
                  :type="externalMenuConfigured(row.path) ? 'success' : 'info'"
                  effect="plain"
                >{{ externalMenuConfigured(row.path) ? '外部系统' : '待配参数' }}</ElTag>
                <ElTag v-else-if="normalizeMenuLayout(row.layout, row.componentKey) === 'bigscreen'" size="small" type="primary" effect="plain">数据大屏</ElTag>
                <ElTag v-else-if="normalizeMenuLayout(row.layout, row.componentKey) === 'fullscreen'" size="small" type="primary" effect="plain">全屏单页</ElTag>
                <ElTag v-else-if="row.patientContextRequired" size="small" type="warning" effect="plain">患者入口</ElTag>
                <ElTag v-else-if="row.navigationVisible" size="small" effect="plain">应用菜单</ElTag>
                <ElTag v-else size="small" type="info" effect="plain">隐藏路由</ElTag>
              </template>
            </ElTableColumn>
            <ElTableColumn label="状态" width="80">
              <template #default="{row}"><ElTag size="small" :type="row.enabled ? 'success' : 'info'" effect="plain">{{ row.enabled ? '启用' : '停用' }}</ElTag></template>
            </ElTableColumn>
            <ElTableColumn label="操作" width="128" fixed="right">
              <template #default="{row}">
                <ElButton link type="primary" @click="openEditMenu(row)">编辑</ElButton>
                <ElButton link type="danger" @click="removeMenu(row)">删除</ElButton>
              </template>
            </ElTableColumn>
            </ElTable>
          </div>
        </template>
        <ElEmpty v-else description="请选择应用" />
      </main>
    </div>

    <EmisDialog v-model="applicationDialogVisible" :title="applicationDialogMode === 'create' ? '新增应用' : '编辑应用'" width="min(720px, calc(100vw - 32px))" destroy-on-close append-to-body align-center :close-on-click-modal="false">
      <ElForm label-position="top" class="config-form" @submit.prevent="saveApplication">
        <ElFormItem label="应用名称" required><ElInput v-model="applicationForm.name" maxlength="80" /></ElFormItem>
        <ElFormItem label="应用标识" required><ElInput v-model="applicationForm.applicationKey" :disabled="applicationDialogMode === 'edit'" maxlength="64" /></ElFormItem>
        <ElFormItem label="应用简称"><ElInput v-model="applicationForm.shortName" maxlength="30" /></ElFormItem>
        <ElFormItem label="应用图标" required>
          <ElSelect v-model="applicationForm.iconKey" filterable>
            <ElOption v-for="option in applicationIconOptions" :key="option.key" :label="option.label" :value="option.key">
              <span class="icon-option"><component :is="applicationIcon(option.key)" />{{ option.label }}</span>
            </ElOption>
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="应用颜色" required><ElColorPicker v-model="applicationForm.color" /><ElInput v-model="applicationForm.color" /></ElFormItem>
        <ElFormItem label="图标底色" required><ElColorPicker v-model="applicationForm.softColor" /><ElInput v-model="applicationForm.softColor" /></ElFormItem>
        <ElFormItem label="排序"><ElInputNumber v-model="applicationForm.orderNum" :min="0" :max="9999" controls-position="right" /></ElFormItem>
        <ElFormItem label="启用状态"><ElSwitch v-model="applicationForm.enabled" /></ElFormItem>
        <ElFormItem label="应用描述" class="form-wide"><ElInput v-model="applicationForm.description" type="textarea" :rows="3" maxlength="300" show-word-limit /></ElFormItem>
        <ElFormItem label="默认入口" class="form-wide">
          <ElSelect v-model="applicationForm.defaultPath" filterable allow-create clearable>
            <ElOption v-for="menu in selectedMenus.filter(item => item.nodeType !== 'DIRECTORY')" :key="menu.menuId" :label="`${menu.title} · ${menu.path}`" :value="menu.path" />
          </ElSelect>
        </ElFormItem>
      </ElForm>
      <template #footer><ElButton @click="applicationDialogVisible = false">取消</ElButton><ElButton type="primary" :loading="saving" @click="saveApplication">保存</ElButton></template>
    </EmisDialog>

    <EmisDialog v-model="menuDialogVisible" :title="menuDialogMode === 'create' ? '新增菜单' : '编辑菜单'" width="min(960px, calc(100vw - 32px))" class="application-menu-dialog" destroy-on-close append-to-body align-center :close-on-click-modal="false">
      <ElForm label-position="top" class="config-form" @submit.prevent="saveMenu">
        <ElFormItem label="菜单类型" required class="form-wide">
          <ElSegmented :model-value="menuNodeType" :options="menuNodeTypeOptions" :disabled="menuDialogMode === 'edit'" @change="changeMenuNodeType" />
        </ElFormItem>
        <ElFormItem label="菜单名称" required><ElInput v-model="menuForm.title" maxlength="80" /></ElFormItem>
        <ElFormItem label="菜单标识" required><ElInput v-model="menuForm.menuKey" :disabled="menuDialogMode === 'edit'" maxlength="64" /></ElFormItem>
        <ElFormItem label="菜单图标" required>
          <ElSelect v-model="menuForm.iconKey" filterable>
            <ElOption v-for="option in applicationIconOptions" :key="option.key" :label="option.label" :value="option.key">
              <span class="icon-option"><component :is="applicationIcon(option.key)" />{{ option.label }}</span>
            </ElOption>
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="排序"><ElInputNumber v-model="menuForm.orderNum" :min="0" :max="9999" controls-position="right" /></ElFormItem>

        <ElFormItem v-if="menuNodeType === 'PAGE'" label="业务分组">
          <ElSelect v-model="menuForm.parentMenuId" filterable clearable placeholder="根目录（不分组）" @change="changeParentDirectory" @clear="menuForm.parentMenuId = null">
            <ElOption v-for="directory in directoryOptions" :key="directory.menuId" :label="directory.title" :value="directory.menuId" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem v-if="menuNodeType === 'PAGE'" label="入口功能" required>
          <ElSegmented :model-value="menuEntryType" :options="menuEntryTypeOptions" @change="changeMenuEntryType" />
        </ElFormItem>
        <ElFormItem v-if="menuNodeType === 'PAGE' && menuEntryType === 'internal'" label="页面组件" required>
          <ElSelect v-model="menuForm.componentKey" filterable @change="selectComponent">
            <ElOption v-for="option in applicationComponentOptions" :key="option.key" :label="option.label" :value="option.key" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem v-if="menuNodeType === 'PAGE' && menuEntryType === 'internal'" label="权限模块" required>
          <ElInput v-model="menuForm.permissionModule" maxlength="64" />
        </ElFormItem>
        <ElFormItem v-if="menuNodeType === 'PAGE' && menuEntryType === 'internal'" label="菜单路径" required class="form-wide"><ElInput v-model="menuForm.path" maxlength="180" /></ElFormItem>
        <ElFormItem v-else-if="menuNodeType === 'PAGE'" label="目标地址" required class="form-wide">
          <ElInput v-model="externalTargetUrl" maxlength="500" placeholder="https://partner.example.com/page" />
        </ElFormItem>
        <ElFormItem v-if="menuNodeType === 'PAGE' && menuEntryType === 'external'" label="跳转参数" class="form-wide external-parameters-form">
          <div class="external-parameters">
            <div class="external-parameters-toolbar">
              <span>{{ externalParameters.length }} 个参数</span>
              <ElButton :icon="Plus" size="small" @click="addExternalParameter">新增参数</ElButton>
            </div>
            <div v-for="(parameter, index) in externalParameters" :key="index" class="external-parameter-row">
              <ElInput v-model="parameter.name" maxlength="100" placeholder="参数名" aria-label="参数名" />
              <ElSelect v-model="parameter.source" aria-label="参数来源" @change="changeExternalParameterSource(parameter)">
                <ElOption v-for="option in externalMenuParameterSourceOptions" :key="option.value" :label="option.label" :value="option.value" />
              </ElSelect>
              <ElInput
                v-if="parameter.source === 'fixed' || parameter.source === 'route-query'"
                v-model="parameter.value"
                maxlength="200"
                :placeholder="parameter.source === 'fixed' ? '参数值' : '页面参数名'"
                :aria-label="parameter.source === 'fixed' ? '固定参数值' : '页面参数名'"
              />
              <span v-else class="runtime-parameter-value">运行时获取</span>
              <ElTooltip content="删除参数" placement="top">
                <ElButton :icon="Delete" circle aria-label="删除参数" @click="removeExternalParameter(index)" />
              </ElTooltip>
            </div>
            <ElEmpty v-if="!externalParameters.length" description="暂无跳转参数" :image-size="52" />
          </div>
        </ElFormItem>

        <ElFormItem v-if="menuNodeType === 'PAGE'" label="固定按钮权限" class="form-wide permission-form-item">
          <div class="permission-editor">
            <div class="permission-editor-toolbar">
              <ElCheckboxGroup v-model="selectedFixedPermissions" class="fixed-permission-options">
                <ElCheckbox v-for="option in fixedPermissionOptions" :key="option.value" :value="option.value">{{ option.label }}</ElCheckbox>
              </ElCheckboxGroup>
              <span class="permission-mask">{{ permissionMaskBinary }}</span>
            </div>
          </div>
        </ElFormItem>

        <ElFormItem v-if="menuNodeType === 'PAGE'" label="其他按钮权限" class="form-wide permission-form-item">
          <div class="permission-editor">
            <div class="permission-editor-toolbar">
              <span>{{ customButtonPermissions.length }} 个编码</span>
              <ElButton :icon="Plus" size="small" @click="addButtonPermission">新增按钮权限</ElButton>
            </div>
            <div v-for="(permission, index) in customButtonPermissions" :key="permission.buttonId || `new-${index}`" class="button-permission-row">
              <ElInput v-model="permission.name" :disabled="permission.buttonId > 0" maxlength="80" placeholder="按钮名称" aria-label="按钮权限名称" />
              <ElTooltip :disabled="permission.buttonId === 0" content="已保存的权限编码不允许修改" placement="top">
                <ElInput v-model="permission.code" :disabled="permission.buttonId > 0" maxlength="64" placeholder="BUTTON_PERMISSION_CODE" aria-label="按钮权限编码" @input="normalizeButtonPermissionCode(permission)" />
              </ElTooltip>
              <ElTag v-if="permission.buttonId" size="small" type="info" effect="plain">已保存</ElTag>
              <ElTooltip v-else content="移除" placement="top">
                <ElButton :icon="Delete" circle aria-label="移除按钮权限" @click="removeButtonPermission(index)" />
              </ElTooltip>
            </div>
            <ElEmpty v-if="!customButtonPermissions.length" description="暂无其他按钮权限" :image-size="52" />
          </div>
        </ElFormItem>

        <ElFormItem label="启用状态"><ElSwitch v-model="menuForm.enabled" /></ElFormItem>
        <ElFormItem label="显示在应用菜单"><ElSwitch v-model="menuForm.navigationVisible" /></ElFormItem>
        <ElFormItem v-if="menuNodeType === 'PAGE' && menuEntryType === 'internal'" label="需要患者上下文" class="form-wide"><ElSwitch v-model="menuForm.patientContextRequired" /></ElFormItem>
        <ElFormItem v-if="menuNodeType === 'PAGE' && menuEntryType === 'internal'" label="页面布局" class="form-wide">
          <ElSelect v-model="menuForm.layout">
            <ElOption v-for="option in menuLayoutOptions" :key="option.key" :label="option.label" :value="option.key" />
          </ElSelect>
        </ElFormItem>
      </ElForm>
      <template #footer><ElButton @click="menuDialogVisible = false">取消</ElButton><ElButton type="primary" :loading="saving" @click="saveMenu">保存</ElButton></template>
    </EmisDialog>
  </section>
</template>

<style scoped>
.application-config-page { position: relative; display: grid; height: 100%; min-height: 0; grid-template-rows: auto minmax(0, 1fr); color: #273541; background: #fff; isolation: isolate; }
.config-toolbar { display: flex; min-height: 68px; align-items: center; justify-content: space-between; gap: 16px; padding: 0 22px; border-bottom: 1px solid #e4e9ee; }
.config-toolbar > div:first-child { display: flex; align-items: baseline; gap: 10px; }
.config-toolbar h1 { margin: 0; font-size: 18px; letter-spacing: 0; }
.config-toolbar span { color: #85919d; font-size: 12px; }
.toolbar-actions, .heading-actions { display: flex; align-items: center; gap: 8px; }
.config-workspace { display: grid; min-height: 0; grid-template-columns: 250px minmax(0, 1fr); }
.application-list { min-height: 0; overflow: auto; border-right: 1px solid #e4e9ee; background: #f8fafb; }
.application-list-item { display: grid; width: 100%; min-height: 68px; grid-template-columns: 38px minmax(0, 1fr) auto; align-items: center; gap: 10px; padding: 10px 13px; border: 0; border-bottom: 1px solid #edf0f3; color: inherit; background: transparent; cursor: pointer; font: inherit; text-align: left; }
.application-list-item:hover { background: #f1f5f8; }
.application-list-item.active { background: #eaf3fb; box-shadow: inset 3px 0 #2878d0; }
.list-app-icon, .heading-icon { display: grid; width: 38px; height: 38px; flex: 0 0 auto; place-items: center; border-radius: 7px; }
.list-app-icon svg { width: 20px; height: 20px; }
.list-app-copy, .menu-name-cell > span, .menu-config-heading > div:first-child > span:last-child { display: grid; min-width: 0; gap: 3px; }
.list-app-copy strong, .list-app-copy small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.list-app-copy strong { font-size: 13px; }
.list-app-copy small { color: #87929d; font-size: 11px; }
.menu-config { display: grid; min-width: 0; min-height: 0; grid-template-rows: auto minmax(0, 1fr); }
.menu-config-heading { display: flex; min-height: 66px; align-items: center; justify-content: space-between; gap: 14px; padding: 9px 16px; border-bottom: 1px solid #e8ecf0; }
.menu-config-heading > div:first-child { display: flex; min-width: 0; align-items: center; gap: 10px; }
.heading-icon { width: 40px; height: 40px; }
.heading-icon svg { width: 22px; height: 22px; }
.menu-config-heading strong { font-size: 14px; }
.menu-config-heading small { color: #8b96a1; font-size: 11px; }
.menu-table-region { position: relative; min-width: 0; min-height: 0; }
.root-menu-drop-zone { position: absolute; z-index: 4; top: 7px; right: 14px; left: 14px; display: flex; min-height: 36px; align-items: center; justify-content: center; gap: 8px; border: 1px dashed #8fa6ba; border-radius: 6px; color: #455d71; background: #f7fafc; font-size: 12px; pointer-events: auto; }
.root-menu-drop-zone.active { border-color: #2878d0; color: #155fae; background: #eaf3fc; }
.root-menu-drop-zone svg { width: 16px; height: 16px; }
.menu-row-drop-target { position: relative; display: flex; min-width: 0; min-height: 34px; align-items: center; gap: 7px; margin: -5px -8px; padding: 5px 8px; border-radius: 4px; }
.menu-row-drop-target.is-drop-before { box-shadow: inset 0 2px #2878d0; }
.menu-row-drop-target.is-drop-inside { color: #155fae; background: #eaf3fc; }
.menu-row-drop-target.is-drop-after { box-shadow: inset 0 -2px #2878d0; }
.menu-drag-handle { display: grid; width: 24px; height: 24px; flex: 0 0 24px; place-items: center; padding: 0; border: 0; border-radius: 4px; color: #8695a3; background: transparent; cursor: grab; }
.menu-drag-handle:hover { color: #2878d0; background: #edf4fa; }
.menu-drag-handle:focus-visible { outline: 2px solid #2878d0; outline-offset: 1px; }
.menu-drag-handle:active { cursor: grabbing; }
.menu-drag-handle:disabled { color: #bdc5cc; cursor: not-allowed; }
.menu-drag-handle svg { width: 15px; height: 15px; }
.menu-name-cell { display: flex; align-items: center; gap: 9px; }
.menu-name-cell > svg { width: 17px; height: 17px; flex: 0 0 auto; color: #617384; }
.menu-name-cell strong { font-size: 12px; }
.menu-name-cell small { color: #909aa4; font-size: 10px; }
.config-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 18px; }
.config-form :deep(.el-select), .config-form :deep(.el-input-number) { width: 100%; }
.config-form :deep(.el-form-item:has(.el-color-picker)) .el-form-item__content { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 8px; }
.form-wide { grid-column: 1 / -1; }
.icon-option { display: flex; align-items: center; gap: 8px; }
.icon-option svg { width: 17px; height: 17px; }
.external-parameters-form :deep(.el-form-item__content) { display: block; }
.external-parameters { overflow: hidden; border: 1px solid #dfe5eb; border-radius: 6px; background: #fff; }
.external-parameters-toolbar { display: flex; min-height: 44px; align-items: center; justify-content: space-between; gap: 12px; padding: 6px 10px; border-bottom: 1px solid #e8edf1; background: #f7f9fb; }
.external-parameters-toolbar span { color: #74818d; font-size: 12px; }
.external-parameter-row { display: grid; min-height: 50px; grid-template-columns: minmax(110px, 0.8fr) minmax(150px, 0.9fr) minmax(180px, 1.2fr) 32px; align-items: center; gap: 8px; padding: 8px 10px; border-bottom: 1px solid #edf1f4; }
.external-parameter-row:last-child { border-bottom: 0; }
.runtime-parameter-value { display: flex; min-width: 0; min-height: 32px; align-items: center; padding: 0 11px; border: 1px solid #e4e7ed; border-radius: 4px; color: #909399; background: #f5f7fa; font-size: 12px; }
.permission-form-item :deep(.el-form-item__content) { display: block; }
.permission-editor { overflow: hidden; border: 1px solid #dfe5eb; border-radius: 6px; background: #fff; }
.permission-editor-toolbar { display: flex; min-height: 44px; align-items: center; justify-content: space-between; gap: 12px; padding: 7px 10px; background: #f7f9fb; }
.permission-editor-toolbar > span { color: #74818d; font-size: 12px; }
.fixed-permission-options { display: flex; flex-wrap: wrap; gap: 4px 18px; }
.fixed-permission-options :deep(.el-checkbox) { margin-right: 0; }
.permission-mask { flex: 0 0 auto; padding: 3px 7px; border: 1px solid #d9e1e8; border-radius: 4px; color: #344656 !important; background: #fff; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px !important; }
.button-permission-row { display: grid; min-height: 50px; grid-template-columns: minmax(150px, .7fr) minmax(220px, 1.3fr) 72px; align-items: center; gap: 8px; padding: 8px 10px; border-top: 1px solid #edf1f4; }
.button-permission-row > :deep(.el-tag) { justify-self: start; }
.button-permission-row > :deep(.el-button) { justify-self: end; }
:global(.application-menu-dialog:not(.is-fullscreen) .el-dialog__body) { max-height: min(72dvh, 760px); overflow: auto; }
@media (max-width: 900px) { .config-workspace { grid-template-columns: 210px minmax(0, 1fr); } .heading-actions .el-button { padding-inline: 9px; } }
@media (max-width: 700px) {
  .config-toolbar { min-height: 0; align-items: stretch; flex-direction: column; padding: 12px; }
  .config-toolbar > div:first-child { min-height: 28px; }
  .config-toolbar h1 { white-space: nowrap; }
  .toolbar-actions { width: 100%; justify-content: flex-end; }
  .config-workspace { grid-template-columns: 1fr; grid-template-rows: auto minmax(0, 1fr); }
  .application-list { display: flex; max-height: 86px; overflow-x: auto; overflow-y: hidden; border-right: 0; border-bottom: 1px solid #e4e9ee; }
  .application-list-item { min-width: 210px; border-right: 1px solid #edf0f3; }
  .menu-config-heading { align-items: flex-start; flex-direction: column; }
  .heading-actions { width: 100%; overflow-x: auto; padding-bottom: 2px; }
  .heading-actions .el-button { flex: 0 0 auto; }
  .config-form { grid-template-columns: 1fr; }
  .form-wide { grid-column: auto; }
  .external-parameter-row { grid-template-columns: minmax(0, 1fr); }
  .external-parameter-row > :deep(.el-button) { justify-self: end; }
  .permission-editor-toolbar { align-items: flex-start; flex-direction: column; }
  .button-permission-row { grid-template-columns: minmax(0, 1fr); }
  .button-permission-row > :deep(.el-tag), .button-permission-row > :deep(.el-button) { justify-self: end; }
}
</style>
