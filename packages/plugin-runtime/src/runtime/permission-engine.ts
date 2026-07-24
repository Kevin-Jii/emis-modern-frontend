import type {
  RuntimeExecutionContext,
  RuntimePermissionDecision,
  RuntimePermissionPolicy,
  RuntimePermissionRequirement
} from '@emis/plugin-contract';
import {RuntimeExtensionRegistry} from './extension-registry.js';

const ALLOW: RuntimePermissionDecision = {
  allowed: true,
  visible: true,
  enabled: true,
  readonly: false,
  reasons: []
};

function fieldRank(value: 'hidden' | 'readonly' | 'editable') {
  return value === 'hidden' ? 2 : value === 'readonly' ? 1 : 0;
}

export class RuntimePermissionEngine {
  constructor(readonly extensions: RuntimeExtensionRegistry) {}

  async evaluate(
    requirement: RuntimePermissionRequirement | null | undefined,
    context: RuntimeExecutionContext
  ): Promise<RuntimePermissionDecision> {
    if (!requirement) return ALLOW;
    const all = await Promise.all((requirement.all || []).map(policy => this.evaluatePolicy(policy, context)));
    const any = await Promise.all((requirement.any || []).map(policy => this.evaluatePolicy(policy, context)));
    const not = await Promise.all((requirement.not || []).map(policy => this.evaluatePolicy(policy, context)));
    const allowed = all.every(item => item.allowed)
      && (!any.length || any.some(item => item.allowed))
      && not.every(item => !item.allowed);
    const decisions = [...all, ...any.filter(item => item.allowed), ...not.filter(item => item.allowed)];
    const fields: Record<string, 'hidden' | 'readonly' | 'editable'> = {};
    for (const decision of decisions) {
      for (const [field, access] of Object.entries(decision.fields || {})) {
        if (!fields[field] || fieldRank(access) > fieldRank(fields[field])) fields[field] = access;
      }
    }
    return {
      allowed,
      visible: allowed && decisions.every(item => item.visible),
      enabled: allowed && decisions.every(item => item.enabled),
      readonly: !allowed || decisions.some(item => item.readonly),
      ...(Object.keys(fields).length ? {fields} : {}),
      dataScope: Object.assign({}, ...decisions.map(item => item.dataScope || {})),
      reasons: decisions.flatMap(item => item.reasons)
    };
  }

  private async evaluatePolicy(policy: RuntimePermissionPolicy, context: RuntimeExecutionContext) {
    const provider = this.extensions.permission(policy.kind);
    if (!provider) {
      return {
        allowed: false,
        visible: false,
        enabled: false,
        readonly: true,
        reasons: [`未注册权限提供器 ${policy.kind}`]
      } satisfies RuntimePermissionDecision;
    }
    return provider.evaluate(policy, context);
  }
}
