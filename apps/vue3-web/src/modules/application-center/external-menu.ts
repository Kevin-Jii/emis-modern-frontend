import type {AuthUser} from '@emis/shared-store';

export const EXTERNAL_MENU_COMPONENT_KEY = 'external-link';

export type ExternalMenuParameterSource =
  | 'fixed'
  | 'project-id'
  | 'system-id'
  | 'user-id'
  | 'user-name'
  | 'department-id'
  | 'department-name'
  | 'hospital-code'
  | 'hospital-rdn'
  | 'route-query';

export type ExternalMenuParameter = {
  name: string;
  source: ExternalMenuParameterSource;
  value: string;
};

export type ExternalMenuConfiguration = {
  targetUrl: string;
  parameters: ExternalMenuParameter[];
};

export type ExternalMenuRuntimeContext = {
  projectId: string;
  systemId: string;
  user: AuthUser | null;
  query: Record<string, unknown>;
};

export const externalMenuParameterSourceOptions: Array<{
  value: ExternalMenuParameterSource;
  label: string;
}> = [
  {value: 'fixed', label: '固定值'},
  {value: 'project-id', label: '当前项目 ID'},
  {value: 'system-id', label: '当前系统 ID'},
  {value: 'user-id', label: '当前用户 ID'},
  {value: 'user-name', label: '当前用户姓名'},
  {value: 'department-id', label: '当前科室 ID'},
  {value: 'department-name', label: '当前科室名称'},
  {value: 'hospital-code', label: '当前医院编码'},
  {value: 'hospital-rdn', label: '当前医院 RDN'},
  {value: 'route-query', label: '当前页面参数'}
];

const SERIALIZATION_ORIGIN = 'https://external-menu.invalid';
const EXTERNAL_PATH_PREFIX = '/external-system/';
const PARAMETER_PREFIX = 'p:';
const sources = new Set(externalMenuParameterSourceOptions.map(option => option.value));

export function isExternalMenuComponent(componentKey: string) {
  return componentKey === EXTERNAL_MENU_COMPONENT_KEY;
}

export function parseExternalMenuPath(path: string): ExternalMenuConfiguration {
  try {
    const configUrl = new URL(path, SERIALIZATION_ORIGIN);
    if (!configUrl.pathname.startsWith(EXTERNAL_PATH_PREFIX)) return emptyConfiguration();
    const parameters: ExternalMenuParameter[] = [];
    for (const [key, descriptor] of configUrl.searchParams.entries()) {
      if (!key.startsWith(PARAMETER_PREFIX)) continue;
      parameters.push(parseParameter(key.slice(PARAMETER_PREFIX.length), descriptor));
    }
    return {targetUrl: configUrl.searchParams.get('target') || '', parameters};
  } catch {
    return emptyConfiguration();
  }
}

export function serializeExternalMenuPath(menuKey: string, configuration: ExternalMenuConfiguration) {
  const error = validateExternalMenuConfiguration(configuration, false);
  if (error) throw new Error(error);
  const configUrl = new URL(`${EXTERNAL_PATH_PREFIX}${encodeURIComponent(menuKey)}`, SERIALIZATION_ORIGIN);
  configUrl.searchParams.set('target', normalizedTargetUrl(configuration.targetUrl));
  for (const parameter of configuration.parameters) {
    configUrl.searchParams.set(`${PARAMETER_PREFIX}${parameter.name.trim()}`, parameterDescriptor(parameter));
  }
  return `${configUrl.pathname}${configUrl.search}`;
}

export function validateExternalMenuConfiguration(configuration: ExternalMenuConfiguration, requireParameters = true) {
  const targetError = validateTargetUrl(configuration.targetUrl);
  if (targetError) return targetError;
  if (requireParameters && !configuration.parameters.length) return '外部系统菜单至少需要配置一个跳转参数';
  const parameterNames = new Set<string>();
  for (const parameter of configuration.parameters) {
    const name = parameter.name.trim();
    if (!name) return '请填写外部系统参数名';
    if (name.length > 100 || /[&=\u0000-\u001f]/.test(name)) return `参数名“${name}”格式不正确`;
    if (parameterNames.has(name)) return `参数名“${name}”不能重复`;
    parameterNames.add(name);
    if (!sources.has(parameter.source)) return `参数“${name}”的数据来源无效`;
    if ((parameter.source === 'fixed' || parameter.source === 'route-query') && !parameter.value.trim()) {
      return parameter.source === 'fixed' ? `请填写参数“${name}”的固定值` : `请填写参数“${name}”对应的页面参数名`;
    }
  }
  return '';
}

export function externalMenuConfigured(path: string) {
  return !validateExternalMenuConfiguration(parseExternalMenuPath(path));
}

export function externalMenuTarget(path: string) {
  return parseExternalMenuPath(path).targetUrl;
}

export function resolveExternalMenuUrl(path: string, context: ExternalMenuRuntimeContext): {url?: string; reason?: string} {
  const configuration = parseExternalMenuPath(path);
  const error = validateExternalMenuConfiguration(configuration);
  if (error) return {reason: error};
  const targetUrl = new URL(normalizedTargetUrl(configuration.targetUrl));
  for (const parameter of configuration.parameters) {
    const value = resolveParameterValue(parameter, context).trim();
    if (!value) return {reason: `缺少参数“${parameter.name}”的运行时值，不能打开外部系统`};
    targetUrl.searchParams.set(parameter.name.trim(), value);
  }
  return {url: targetUrl.toString()};
}

function validateTargetUrl(targetUrl: string) {
  try {
    const url = new URL(targetUrl.trim());
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return '外部系统地址仅支持 HTTP 或 HTTPS';
    if (url.username || url.password) return '外部系统地址不能包含账号或密码';
    if (url.search) return '目标地址不能直接包含参数，请在跳转参数中单独配置';
    return '';
  } catch {
    return '请填写有效的外部系统地址';
  }
}

function normalizedTargetUrl(targetUrl: string) {
  return new URL(targetUrl.trim()).toString();
}

function parameterDescriptor(parameter: ExternalMenuParameter) {
  if (parameter.source === 'fixed') return `fixed:${parameter.value.trim()}`;
  if (parameter.source === 'route-query') return `query:${parameter.value.trim()}`;
  return `context:${parameter.source}`;
}

function parseParameter(name: string, descriptor: string): ExternalMenuParameter {
  if (descriptor.startsWith('query:')) return {name, source: 'route-query', value: descriptor.slice(6)};
  if (descriptor.startsWith('context:')) {
    const source = descriptor.slice(8) as ExternalMenuParameterSource;
    return {name, source, value: ''};
  }
  return {name, source: 'fixed', value: descriptor.startsWith('fixed:') ? descriptor.slice(6) : descriptor};
}

function resolveParameterValue(parameter: ExternalMenuParameter, context: ExternalMenuRuntimeContext) {
  const user = context.user;
  switch (parameter.source) {
    case 'fixed': return parameter.value;
    case 'project-id': return context.projectId;
    case 'system-id': return context.systemId;
    case 'user-id': return stringValue(user?.userId);
    case 'user-name': return stringValue(user?.empName || user?.userName);
    case 'department-id': return stringValue(user?.deptId);
    case 'department-name': return stringValue(user?.deptName);
    case 'hospital-code': return stringValue(user?.hospitalCode);
    case 'hospital-rdn': return stringValue(user?.hospitalRdn);
    case 'route-query': {
      const queryValue = context.query[parameter.value.trim()];
      return Array.isArray(queryValue) ? stringValue(queryValue[0]) : stringValue(queryValue);
    }
  }
}

function stringValue(value: unknown) {
  return value === null || value === undefined ? '' : String(value);
}

function emptyConfiguration(): ExternalMenuConfiguration {
  return {targetUrl: '', parameters: []};
}
