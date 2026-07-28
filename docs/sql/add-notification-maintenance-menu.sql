-- 在“系统设置”应用中增加“消息通知维护”菜单。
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
  'settings-notifications',
  '消息通知维护',
  '/system/notifications',
  'notification-maintenance',
  'bell',
  '应用中心',
  'NOTIFICATION_MANAGEMENT',
  20,
  1,
  1,
  0
FROM project_business_applications AS application
WHERE application.application_key = 'system-settings'
ON DUPLICATE KEY UPDATE
  title = VALUES(title),
  path = VALUES(path),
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
  '消息通知维护',
  'system/notifications',
  'notification-maintenance',
  'C',
  'NOTIFICATION_MANAGEMENT',
  CONCAT(project.project_id, ':NOTIFICATION_MANAGEMENT:0000'),
  'Bell',
  986,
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
      AND (
        existing.module_code IN ('NOTIFICATION_MANAGEMENT', 'NOTIFICATION_CENTER')
        OR existing.path = 'system/notifications'
      )
  );

UPDATE project_menus
SET menu_name = '消息通知维护',
    path = 'system/notifications',
    component = 'notification-maintenance',
    menu_type = 'C',
    module_code = 'NOTIFICATION_MANAGEMENT',
    permission_code = CONCAT(project_id, ':NOTIFICATION_MANAGEMENT:0000'),
    icon = 'Bell',
    order_num = 986,
    visible = '0',
    status = '0'
WHERE module_code IN ('NOTIFICATION_MANAGEMENT', 'NOTIFICATION_CENTER')
   OR path = 'system/notifications';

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
 AND menu.module_code = 'NOTIFICATION_MANAGEMENT'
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
WHERE menu.menu_key = 'settings-notifications'
ORDER BY application.project_id;
