import type {RuntimeAstNode, RuntimeExecutionContext} from '@emis/plugin-contract';
import {RuntimeExtensionRegistry} from './extension-registry.js';

export class RuntimeRendererEngine {
  constructor(
    readonly framework: string,
    readonly extensions: RuntimeExtensionRegistry
  ) {}

  render(node: RuntimeAstNode, context: RuntimeExecutionContext): unknown {
    if (node.kind === 'application' || node.kind === 'page') {
      return node.children.map(child => this.render(child, context));
    }
    const renderer = this.extensions.widget(this.framework, node.type);
    if (!renderer) throw new Error(`未注册 ${this.framework} Widget renderer: ${node.type}`);
    return renderer.render(node, {
      ...context,
      widgetId: node.id,
      renderChildren: target => target.children.map(child => this.render(child, context)),
      renderSlot: (target, slot) => (target.slots[slot] || []).map(child => this.render(child, context))
    });
  }
}
