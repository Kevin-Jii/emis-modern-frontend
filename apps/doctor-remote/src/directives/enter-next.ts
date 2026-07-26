import type {Directive, DirectiveBinding} from 'vue';

export type EnterNextOptions = {
  loop?: boolean;
  onEnd?: () => void;
};

const candidateSelector = [
  'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"])',
  'textarea',
  'select',
  '[contenteditable="true"]',
  '[data-enter-next-target]'
].join(',');

type EnterNextState = {
  options: EnterNextOptions;
  handler: (event: KeyboardEvent) => void;
};

const states = new WeakMap<HTMLElement, EnterNextState>();

function isPlainEnter(event: KeyboardEvent) {
  return event.key === 'Enter'
    && !event.shiftKey
    && !event.altKey
    && !event.ctrlKey
    && !event.metaKey
    && !event.isComposing
    && event.keyCode !== 229;
}

function isVisible(element: HTMLElement) {
  if (element.hidden || element.getAttribute('aria-hidden') === 'true') return false;
  if (typeof element.getClientRects !== 'function') return true;
  return element.getClientRects().length > 0;
}

function isCandidate(element: HTMLElement) {
  if (!isVisible(element) || element.matches(':disabled, [aria-disabled="true"], [data-enter-next-skip]')) return false;
  if (element instanceof HTMLTextAreaElement && !element.hasAttribute('data-enter-next-target')) return false;
  if (element instanceof HTMLInputElement && element.readOnly) {
    return Boolean(element.closest('.el-select, .el-date-editor, [data-enter-next-target]'));
  }
  return element.tabIndex >= 0 || element.matches('input, textarea, select, [contenteditable="true"]');
}

export function resolveNextEnterTarget<T>(current: T, candidates: readonly T[], loop = false) {
  const index = candidates.indexOf(current);
  if (index >= 0 && index + 1 < candidates.length) return candidates[index + 1];
  return loop && candidates.length ? candidates[0] : undefined;
}

function editableTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return undefined;
  if (target.matches(candidateSelector)) return target;
  return target.closest<HTMLElement>(candidateSelector) || undefined;
}

function focusNext(container: HTMLElement, current: HTMLElement, options: EnterNextOptions) {
  const candidates = Array.from(container.querySelectorAll<HTMLElement>(candidateSelector)).filter(isCandidate);
  const next = resolveNextEnterTarget(current, candidates, options.loop);
  if (next) {
    next.focus({preventScroll: true});
    if (next instanceof HTMLInputElement && next.select && !next.readOnly) next.select();
    next.scrollIntoView({block: 'nearest', inline: 'nearest'});
    return;
  }
  options.onEnd?.();
}

function optionsFrom(binding: DirectiveBinding<EnterNextOptions | boolean | undefined>): EnterNextOptions {
  return typeof binding.value === 'object' && binding.value ? binding.value : {};
}

export const vEnterNext: Directive<HTMLElement, EnterNextOptions | boolean | undefined> = {
  mounted(element, binding) {
    const state: EnterNextState = {
      options: optionsFrom(binding),
      handler: event => {
        if (!isPlainEnter(event)) return;
        const current = editableTarget(event.target);
        if (!current || !element.contains(current)) return;
        if (current instanceof HTMLTextAreaElement && !current.hasAttribute('data-enter-next-target')) return;
        event.preventDefault();
        queueMicrotask(() => focusNext(element, current, state.options));
      }
    };
    states.set(element, state);
    element.addEventListener('keydown', state.handler, true);
  },
  updated(element, binding) {
    const state = states.get(element);
    if (state) state.options = optionsFrom(binding);
  },
  unmounted(element) {
    const state = states.get(element);
    if (state) element.removeEventListener('keydown', state.handler, true);
    states.delete(element);
  }
};
