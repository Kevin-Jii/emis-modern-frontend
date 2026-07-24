-- 将“护理管理”的 7 个菜单迁移到“护士工作站”应用。
-- 适用于已执行 055_nursing_patient_context_navigation.sql 的数据库。
-- 可重复执行：已迁移的菜单不会重复处理；目标应用存在同名菜单时事务会失败，
-- 避免静默覆盖人工配置。

START TRANSACTION;

UPDATE project_business_application_menus AS menu
JOIN project_business_applications AS source_application
  ON source_application.application_id = menu.application_id
 AND source_application.project_id = menu.project_id
 AND source_application.application_key = 'nursing-management'
JOIN project_business_applications AS target_application
  ON target_application.project_id = menu.project_id
 AND target_application.application_key = 'nurse-workstation'
SET menu.application_id = target_application.application_id,
    menu.navigation_visible = CASE
      WHEN menu.menu_key = 'nursing-overview' THEN 1
      ELSE 0
    END,
    menu.patient_context_required = CASE
      WHEN menu.menu_key = 'nursing-overview' THEN 0
      ELSE 1
    END,
    menu.version = menu.version + 1
WHERE menu.menu_key IN (
  'nursing-overview',
  'nursing-assessment',
  'nursing-records',
  'nursing-handover',
  'nursing-system-assessment',
  'nursing-links',
  'nursing-drug-registration'
);

-- 同步已手工移动的菜单，使患者上下文规则与新目录保持一致。
UPDATE project_business_application_menus AS menu
JOIN project_business_applications AS application
  ON application.application_id = menu.application_id
 AND application.project_id = menu.project_id
 AND application.application_key = 'nurse-workstation'
SET menu.navigation_visible = CASE
      WHEN menu.menu_key = 'nursing-overview' THEN 1
      ELSE 0
    END,
    menu.patient_context_required = CASE
      WHEN menu.menu_key = 'nursing-overview' THEN 0
      ELSE 1
    END,
    menu.version = menu.version + 1
WHERE menu.menu_key IN (
    'nursing-overview',
    'nursing-assessment',
    'nursing-records',
    'nursing-handover',
    'nursing-system-assessment',
    'nursing-links',
    'nursing-drug-registration'
  )
  AND (
    NOT (menu.navigation_visible <=> CASE WHEN menu.menu_key = 'nursing-overview' THEN 1 ELSE 0 END)
    OR NOT (menu.patient_context_required <=> CASE WHEN menu.menu_key = 'nursing-overview' THEN 0 ELSE 1 END)
  );

-- 全部菜单移出后停用空的“护理管理”应用，避免应用中心出现空入口。
UPDATE project_business_applications AS application
SET application.enabled = 0,
    application.version = application.version + 1
WHERE application.application_key = 'nursing-management'
  AND application.enabled <> 0
  AND NOT EXISTS (
    SELECT 1
    FROM project_business_application_menus AS remaining_menu
    WHERE remaining_menu.project_id = application.project_id
      AND remaining_menu.application_id = application.application_id
  );

COMMIT;

SELECT
  application.project_id,
  application.application_key,
  menu.menu_key,
  menu.title,
  menu.path,
  menu.permission_module,
  menu.navigation_visible,
  menu.patient_context_required
FROM project_business_application_menus AS menu
JOIN project_business_applications AS application
  ON application.application_id = menu.application_id
 AND application.project_id = menu.project_id
WHERE menu.menu_key IN (
  'nursing-overview',
  'nursing-assessment',
  'nursing-records',
  'nursing-handover',
  'nursing-system-assessment',
  'nursing-links',
  'nursing-drug-registration'
)
ORDER BY application.project_id, menu.order_num, menu.menu_id;
