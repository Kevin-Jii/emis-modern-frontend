import type {
  RuntimeActionSchema,
  RuntimeExpression,
  RuntimeSchemaDocumentInput,
  RuntimeWidgetSchemaInput
} from '@emis/plugin-contract';
import {
  flattenFormFields,
  isLayoutField,
  type DynamicFormDefinition,
  type DynamicFormField
} from './dynamic-form-types';

const runtimeTypeMap: Record<DynamicFormField['type'], string> = {
  text: 'form.text',
  textarea: 'form.textarea',
  number: 'form.number',
  'search-input': 'form.search-input',
  select: 'form.select',
  radio: 'form.radio',
  checkbox: 'form.checkbox-group',
  image: 'form.image-upload',
  signature: 'form.signature',
  table: 'form.table',
  score: 'form.score',
  'face-score': 'form.face-score',
  date: 'form.date',
  datetime: 'form.datetime',
  switch: 'form.switch',
  section: 'layout.section',
  divider: 'layout.divider',
  layout: 'layout.grid'
};

function fieldExpression(field: DynamicFormField): Record<string, RuntimeExpression> {
  if (!field.visibility.enabled || !field.visibility.fieldKey) return {};
  const {fieldKey, operator, value} = field.visibility;
  const logic = operator === 'equals'
    ? {'==': [{var: `form.${fieldKey}`}, value]}
    : operator === 'not-equals'
      ? {'!=': [{var: `form.${fieldKey}`}, value]}
      : operator === 'contains'
        ? {in: [value, {var: `form.${fieldKey}`}]}
        : operator === 'not-empty'
          ? {'!!': [{var: `form.${fieldKey}`}]}
          : {'!': [{var: `form.${fieldKey}`}]};
  return {visible: {kind: 'json-logic', logic}};
}

function fieldEvents(field: DynamicFormField) {
  return field.events.reduce<Record<string, {actions: RuntimeActionSchema[]}>>((events, item) => {
    const action: RuntimeActionSchema = {
      id: item.id,
      type: item.actionType,
      input: item.actionType === 'toast'
        ? {message: item.value || `${field.label}已变更`}
        : item.actionType === 'call-api'
          ? {url: item.value, method: 'POST', body: {kind: 'formula', formula: `$form.${field.key}`}}
          : item.actionType === 'emit-event'
            ? {name: item.value || `${field.key}:change`}
            : {formId: 'current'}
    };
    const binding = events[item.event] || {actions: []};
    binding.actions.push(action);
    events[item.event] = binding;
    return events;
  }, {});
}

function fieldPermission(field: DynamicFormField) {
  if (!field.permission.enabled || !field.permission.module) return null;
  return {
    all: [{
      id: `${field.id}-permission`,
      kind: 'field' as const,
      resource: field.permission.module,
      action: field.permission.action,
      attributes: {deniedBehavior: field.permission.deniedBehavior},
      fields: [field.key]
    }]
  };
}

function fieldWidget(field: DynamicFormField): RuntimeWidgetSchemaInput {
  if (isLayoutField(field)) {
    return {
      id: field.id,
      type: runtimeTypeMap.layout,
      props: {
        label: field.label,
        gap: field.layout!.gap,
        columns: field.layout!.columns.map(column => ({
          id: column.id,
          title: column.title,
          span: column.span
        }))
      },
      state: {},
      slots: Object.fromEntries(field.layout!.columns.map(column => [
        column.id,
        column.children.map(fieldWidget)
      ])),
      events: {},
      actions: {},
      permission: fieldPermission(field),
      expression: fieldExpression(field),
      style: {tokens: {gridSpan: 24, gap: field.layout!.gap}},
      children: []
    };
  }
  return {
    id: field.id,
    type: runtimeTypeMap[field.type],
    props: {
      name: field.key,
      label: field.label,
      placeholder: field.placeholder,
      description: field.description,
      defaultValue: field.defaultValue,
      required: field.required,
      readonly: field.readonly,
      disabled: field.disabled,
      optionSource: field.optionSource.type,
      dictionaryCode: field.optionSource.type === 'dictionary' ? field.optionSource.dictionaryCode : undefined,
      options: field.optionSource.type === 'static'
        ? field.options.map(({label, value}) => ({label, value}))
        : [],
      image: field.type === 'image' ? field.image : undefined,
      signature: field.type === 'signature' ? field.signature : undefined,
      table: field.type === 'table' ? field.table : undefined,
      score: field.type === 'score' || field.type === 'face-score' ? field.score : undefined,
      search: field.type === 'search-input' ? field.search : undefined,
      validation: field.validation
    },
    state: {},
    slots: {},
    events: fieldEvents(field),
    actions: {},
    permission: fieldPermission(field),
    expression: fieldExpression(field),
    style: {tokens: {gridSpan: field.span}},
    children: []
  };
}

export function formToRuntimeSchema(form: DynamicFormDefinition): RuntimeSchemaDocumentInput {
  const formState = Object.fromEntries(
    flattenFormFields(form.fields)
      .filter(field => !['section', 'divider', 'layout'].includes(field.type))
      .map(field => [field.key, field.defaultValue])
  );
  return {
    schemaVersion: '1.0.0',
    application: {
      id: `dynamic-form-${form.id}`,
      type: 'application',
      version: String(form.publishedVersion || form.draftVersion),
      name: form.name,
      state: {form: formState},
      datasources: [],
      actions: {},
      permission: form.settings.permissionModule
        ? {all: [{id: `${form.id}-page`, kind: 'page', resource: form.settings.permissionModule, action: 'query'}]}
        : null,
      lifecycle: {},
      plugins: [],
      metadata: {
        formCode: form.code,
        status: form.status,
        description: form.description,
        generatedBy: 'EMIS Dynamic Form Designer'
      },
      pages: [{
        id: `page-${form.id}`,
        type: 'page',
        title: form.name,
        route: `/runtime/forms/${form.code.toLowerCase()}`,
        state: {form: formState},
        datasources: [],
        actions: {},
        permission: null,
        lifecycle: {},
        metadata: {formId: form.id},
        layout: {
          id: `layout-${form.id}`,
          type: 'form.layout',
          layout: {kind: 'grid', columns: form.settings.columns, gap: 16},
          props: {
            labelPosition: form.settings.labelPosition,
            labelWidth: form.settings.labelWidth,
            size: form.settings.size,
            submitText: form.settings.submitText,
            resetText: form.settings.resetText,
            showReset: form.settings.showReset
          },
          state: {},
          slots: {},
          events: {},
          actions: {},
          permission: null,
          expression: {},
          style: {},
          children: form.fields.map(fieldWidget)
        }
      }]
    }
  };
}

export function runtimeSchemaJson(form: DynamicFormDefinition) {
  return JSON.stringify(formToRuntimeSchema(form), null, 2);
}
