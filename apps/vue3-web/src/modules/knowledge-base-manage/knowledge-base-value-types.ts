export const knowledgeBaseValueTypes = [
  {label: '文本', value: 'text'},
  {label: '日期', value: 'date'},
  {label: '时间', value: 'time'},
  {label: '数字', value: 'number'},
  {label: '列表', value: 'list'},
  {label: '单选', value: 'single'},
  {label: '多选', value: 'multiple'},
  {label: '系统字典', value: 'system_dictionary'}
];

export function knowledgeBaseValueTypeLabel(valueType: string) {
  return knowledgeBaseValueTypes.find(item => item.value === valueType)?.label || valueType;
}

export function knowledgeBaseNodeSupportsOptions(valueType: string) {
  return valueType === 'list' || valueType === 'single' || valueType === 'multiple';
}
