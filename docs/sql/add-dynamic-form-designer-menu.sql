-- 在“系统设置”应用中增加“动态表单”菜单。
-- 适用于已执行 049_project_business_applications.sql 和
-- 055_nursing_patient_context_navigation.sql 的数据库。
-- 可重复执行：菜单已存在时更新配置，不会产生重复记录。

START TRANSACTION;

INSERT INTO project_business_application_menus (
  project_id,
  application_id,
  menu_key,
  title,
  path,
  component_key,
  icon_key,
  group_name,
  permission_module,
  order_num,
  enabled,
  navigation_visible,
  patient_context_required
)
SELECT
  application.project_id,
  application.application_id,
  'settings-dynamic-forms',
  '动态表单',
  '/system/dynamic-forms',
  'dynamic-form-designer',
  'memo',
  '应用中心',
  'DYNAMIC_FORM_DESIGNER',
  15,
  1,
  1,
  0
FROM project_business_applications AS application
WHERE application.application_key = 'system-settings'
ON DUPLICATE KEY UPDATE
  title = VALUES(title),
  component_key = VALUES(component_key),
  icon_key = VALUES(icon_key),
  group_name = VALUES(group_name),
  permission_module = VALUES(permission_module),
  order_num = VALUES(order_num),
  enabled = VALUES(enabled),
  navigation_visible = VALUES(navigation_visible),
  patient_context_required = VALUES(patient_context_required),
  version = project_business_application_menus.version + 1;

INSERT INTO project_menus (
  project_id,
  parent_id,
  menu_name,
  path,
  component,
  menu_type,
  module_code,
  permission_code,
  icon,
  order_num,
  visible,
  status
)
SELECT
  project.project_id,
  0,
  '动态表单设计器',
  'system/dynamic-forms',
  'dynamic-form-designer',
  'C',
  'DYNAMIC_FORM_DESIGNER',
  CONCAT(project.project_id, ':DYNAMIC_FORM_DESIGNER:0000'),
  'Memo',
  985,
  '0',
  '0'
FROM projects AS project
WHERE project.enabled = 1
  AND EXISTS (
    SELECT 1
    FROM project_business_applications AS application
    WHERE application.project_id = project.project_id
      AND application.application_key = 'system-settings'
  )
  AND NOT EXISTS (
    SELECT 1
    FROM project_menus AS existing
    WHERE existing.project_id = project.project_id
      AND existing.module_code = 'DYNAMIC_FORM_DESIGNER'
  );

UPDATE project_menus
SET menu_name = '动态表单设计器',
    path = 'system/dynamic-forms',
    component = 'dynamic-form-designer',
    menu_type = 'C',
    permission_code = CONCAT(project_id, ':DYNAMIC_FORM_DESIGNER:0000'),
    icon = 'Memo',
    visible = '0',
    status = '0'
WHERE module_code = 'DYNAMIC_FORM_DESIGNER';

-- 管理员本身会被鉴权层视为项目管理员；这里同步一份标准完整权限掩码，
-- 便于后续将管理员角色改为普通角色时仍保留已有授权。
INSERT INTO role_menu_permissions (
  role_id,
  menu_id,
  permission_mask
)
SELECT
  role.role_id,
  menu.menu_id,
  127
FROM roles AS role
JOIN project_menus AS menu
  ON menu.project_id = role.project_id
 AND menu.module_code = 'DYNAMIC_FORM_DESIGNER'
WHERE role.is_admin = 1
  AND role.status = '0'
ON DUPLICATE KEY UPDATE
  permission_mask = VALUES(permission_mask);

COMMIT;

SELECT
  application.project_id,
  application.application_key,
  menu.menu_key,
  menu.title,
  menu.path,
  menu.component_key,
  menu.permission_module,
  menu.navigation_visible
FROM project_business_application_menus AS menu
JOIN project_business_applications AS application
  ON application.application_id = menu.application_id
 AND application.project_id = menu.project_id
WHERE menu.menu_key = 'settings-dynamic-forms'
ORDER BY application.project_id;
