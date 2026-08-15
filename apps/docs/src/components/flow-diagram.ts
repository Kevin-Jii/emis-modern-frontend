import {
  Maximize2,
  Minimize2,
  RefreshCcw,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  createIcons
} from 'lucide';
import componentStyles from '../styles/flow-diagram.css?inline';

const MIN_SCALE = 0.5;
const MAX_SCALE = 3;
const SCALE_STEP = 0.25;
const PAN_STEP = 40;
const MAX_READABLE_WIDTH = 2200;

let diagramId = 0;
let renderQueue = Promise.resolve();

function themeConfig(isDark: boolean) {
  return {
    startOnLoad: false,
    securityLevel: 'strict' as const,
    suppressErrorRendering: true,
    theme: 'base' as const,
    fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif',
    flowchart: {
      htmlLabels: true,
      useMaxWidth: true,
      curve: 'basis' as const
    },
    themeVariables: isDark
      ? {
          background: '#172127',
          primaryColor: '#123c3a',
          primaryBorderColor: '#5eead4',
          primaryTextColor: '#f5f7f8',
          secondaryColor: '#1d262d',
          secondaryTextColor: '#f5f7f8',
          tertiaryColor: '#2c3740',
          tertiaryTextColor: '#f5f7f8',
          lineColor: '#aeb8bf',
          clusterBkg: '#1d262d',
          clusterBorder: '#5b6872',
          edgeLabelBackground: '#172127',
          noteBkgColor: '#2c3740',
          noteTextColor: '#f5f7f8'
        }
      : {
          background: '#ffffff',
          primaryColor: '#d8f3ef',
          primaryBorderColor: '#0f766e',
          primaryTextColor: '#17202a',
          secondaryColor: '#f4f6f7',
          secondaryTextColor: '#17202a',
          tertiaryColor: '#ffffff',
          tertiaryTextColor: '#17202a',
          lineColor: '#53616d',
          clusterBkg: '#f4f6f7',
          clusterBorder: '#cbd3d9',
          edgeLabelBackground: '#ffffff',
          noteBkgColor: '#f4f6f7',
          noteTextColor: '#17202a'
        }
  };
}

function queueMermaidRender<T>(task: () => Promise<T>) {
  const current = renderQueue.then(task, task);
  renderQueue = current.then(
    () => undefined,
    () => undefined
  );
  return current;
}

class FlowDiagram extends HTMLElement {
  private readonly root: ShadowRoot;
  private source = '';
  private label = '项目流程图';
  private scale = 1;
  private panX = 0;
  private panY = 0;
  private resetPanX = 0;
  private resetPanY = 0;
  private pointerId: number | null = null;
  private pointerOrigin = {x: 0, y: 0};
  private panOrigin = {x: 0, y: 0};
  private renderVersion = 0;
  private mounted = false;
  private hasInitialView = false;
  private previousBodyOverflow = '';
  private themeObserver?: MutationObserver;

  constructor() {
    super();
    this.root = this.attachShadow({mode: 'open'});
  }

  connectedCallback() {
    if (this.mounted) return;
    this.mounted = true;
    this.source = this.querySelector('.flow-diagram-source')?.textContent?.trim() || '';
    this.label = this.dataset.label?.trim() || '项目流程图';
    this.renderShell();
    this.bindEvents();
    this.observeTheme();
    void this.renderDiagram();
  }

  disconnectedCallback() {
    this.themeObserver?.disconnect();
    document.removeEventListener('fullscreenchange', this.handleFullscreenChange);
    document.removeEventListener('keydown', this.handleDocumentKeydown, true);
    this.closeExpandedFallback();
  }

  private renderShell() {
    this.root.innerHTML = `
      <style>${componentStyles}</style>
      <section class="shell" data-state="loading" aria-label="流程图">
        <div class="toolbar">
          <span class="label"></span>
          <div class="actions" role="toolbar" aria-label="流程图视图控制">
            ${this.controlButton('zoom-out', '缩小', 'zoom-out', '−')}
            <output class="scale" aria-live="polite">100%</output>
            ${this.controlButton('zoom-in', '放大', 'zoom-in', '+')}
            ${this.controlButton('reset', '复位视图', 'rotate-ccw', '0')}
            <button class="control" type="button" data-action="fullscreen" aria-label="全屏查看">
              <i data-lucide="maximize-2" data-icon="enter"></i>
              <i data-lucide="minimize-2" data-icon="exit" hidden></i>
              <span class="tooltip" role="tooltip">全屏查看</span>
            </button>
          </div>
        </div>
        <div
          class="viewport"
          tabindex="0"
          role="group"
          aria-label="流程图"
          aria-keyshortcuts="+ - 0 ArrowUp ArrowDown ArrowLeft ArrowRight"
        >
          <div class="skeleton" aria-hidden="true">
            <span class="skeleton-row"></span>
            <span class="skeleton-row"></span>
          </div>
          <div class="canvas"></div>
          <div class="error" hidden>
            <p>流程图暂时无法渲染</p>
            <button class="retry" type="button" data-action="retry">
              <i data-lucide="refresh-ccw"></i>
              重新加载
            </button>
          </div>
          <span class="sr-only" aria-live="polite" data-status></span>
        </div>
      </section>
    `;

    const label = this.root.querySelector<HTMLElement>('.label');
    if (label) label.textContent = this.label;
    this.root.querySelector('.shell')?.setAttribute('aria-label', this.label);
    this.viewport?.setAttribute('aria-label', this.label);
    createIcons({
      icons: {Maximize2, Minimize2, RefreshCcw, RotateCcw, ZoomIn, ZoomOut},
      root: this.root,
      attrs: {'stroke-width': 1.8, 'aria-hidden': 'true'}
    });
    this.updateControls();
  }

  private controlButton(action: string, label: string, icon: string, shortcut: string) {
    return `
      <button
        class="control"
        type="button"
        data-action="${action}"
        aria-label="${label}"
        aria-keyshortcuts="${shortcut}"
      >
        <i data-lucide="${icon}"></i>
        <span class="tooltip" role="tooltip">${label}</span>
      </button>
    `;
  }

  private bindEvents() {
    this.root.querySelector('[data-action="zoom-in"]')?.addEventListener('click', () =>
      this.zoomBy(SCALE_STEP)
    );
    this.root.querySelector('[data-action="zoom-out"]')?.addEventListener('click', () =>
      this.zoomBy(-SCALE_STEP)
    );
    this.root.querySelector('[data-action="reset"]')?.addEventListener('click', () =>
      this.resetView()
    );
    this.root.querySelector('[data-action="fullscreen"]')?.addEventListener('click', () =>
      void this.toggleFullscreen()
    );
    this.root.querySelector('[data-action="retry"]')?.addEventListener('click', () =>
      void this.renderDiagram()
    );

    const viewport = this.viewport;
    viewport?.addEventListener('pointerdown', this.handlePointerDown);
    viewport?.addEventListener('pointermove', this.handlePointerMove);
    viewport?.addEventListener('pointerup', this.handlePointerUp);
    viewport?.addEventListener('pointercancel', this.handlePointerUp);
    viewport?.addEventListener('wheel', this.handleWheel, {passive: false});
    viewport?.addEventListener('keydown', this.handleViewportKeydown);
    document.addEventListener('fullscreenchange', this.handleFullscreenChange);
    document.addEventListener('keydown', this.handleDocumentKeydown, true);
  }

  private observeTheme() {
    this.themeObserver = new MutationObserver(() => void this.renderDiagram());
    this.themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme']
    });
  }

  private async renderDiagram() {
    const version = ++this.renderVersion;
    const shell = this.root.querySelector<HTMLElement>('.shell');
    const canvas = this.root.querySelector<HTMLElement>('.canvas');
    const error = this.root.querySelector<HTMLElement>('.error');
    if (!shell || !canvas || !error || !this.source) {
      this.setErrorState();
      return;
    }

    shell.dataset.state = 'loading';
    error.hidden = true;
    this.setStatus('正在渲染流程图');
    this.setControlsDisabled(true);

    try {
      const isDark = document.documentElement.dataset.theme === 'dark';
      const result = await queueMermaidRender(async () => {
        const {default: mermaid} = await import('mermaid');
        mermaid.initialize(themeConfig(isDark));
        return mermaid.render(`flow-diagram-${++diagramId}`, this.source);
      });
      if (version !== this.renderVersion || !this.isConnected) return;

      canvas.innerHTML = result.svg;
      const svg = canvas.querySelector('svg');
      if (!svg) throw new Error('Mermaid did not return an SVG element.');
      svg.removeAttribute('height');
      svg.removeAttribute('width');
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', this.label);
      const viewportWidth = Math.max((this.viewport?.clientWidth || 0) - 48, 0);
      const viewBoxWidth = svg.viewBox.baseVal.width;
      const readableWidth = Math.max(viewportWidth, Math.min(viewBoxWidth, MAX_READABLE_WIDTH));
      svg.style.setProperty('--flow-svg-width', `${Math.ceil(readableWidth)}px`);
      result.bindFunctions?.(canvas);
      if (!this.hasInitialView) this.focusInitialNode(svg);
      shell.dataset.state = 'ready';
      this.setControlsDisabled(false);
      this.applyTransform();
      this.setStatus('流程图已加载');
    } catch (error) {
      if (version !== this.renderVersion) return;
      console.error('[flow-diagram] Mermaid render failed.', error);
      this.setErrorState();
    }
  }

  private setErrorState() {
    const shell = this.root.querySelector<HTMLElement>('.shell');
    const error = this.root.querySelector<HTMLElement>('.error');
    if (shell) shell.dataset.state = 'error';
    if (error) error.hidden = false;
    this.setControlsDisabled(true);
    this.setStatus('流程图渲染失败');
  }

  private zoomBy(amount: number) {
    const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, this.scale + amount));
    if (next === this.scale) return;
    this.scale = next;
    this.applyTransform();
    this.updateControls();
  }

  private resetView() {
    this.scale = 1;
    this.panX = this.resetPanX;
    this.panY = this.resetPanY;
    this.applyTransform();
    this.updateControls();
    this.setStatus('流程图视图已复位');
  }

  private applyTransform() {
    const canvas = this.root.querySelector<HTMLElement>('.canvas');
    if (!canvas) return;
    canvas.style.transform = `translate3d(${this.panX}px, ${this.panY}px, 0) scale(${this.scale})`;
  }

  private focusInitialNode(svg: SVGSVGElement) {
    const firstNode = svg.querySelector<SVGGElement>('.node');
    const viewport = this.viewport;
    if (!firstNode || !viewport) return;

    const viewportRect = viewport.getBoundingClientRect();
    const nodeRect = firstNode.getBoundingClientRect();
    const targetX = Math.max(16, (viewportRect.width - nodeRect.width) / 2);
    this.panX = targetX - (nodeRect.left - viewportRect.left);
    this.panY = 24 - (nodeRect.top - viewportRect.top);
    this.resetPanX = this.panX;
    this.resetPanY = this.panY;
    this.hasInitialView = true;
  }

  private updateControls() {
    const scale = this.root.querySelector<HTMLOutputElement>('.scale');
    const zoomIn = this.root.querySelector<HTMLButtonElement>('[data-action="zoom-in"]');
    const zoomOut = this.root.querySelector<HTMLButtonElement>('[data-action="zoom-out"]');
    if (scale) scale.value = `${Math.round(this.scale * 100)}%`;
    if (zoomIn) zoomIn.disabled = this.scale >= MAX_SCALE;
    if (zoomOut) zoomOut.disabled = this.scale <= MIN_SCALE;
  }

  private setControlsDisabled(disabled: boolean) {
    for (const button of this.root.querySelectorAll<HTMLButtonElement>(
      '.control:not([data-action="fullscreen"])'
    )) {
      button.disabled = disabled;
    }
    if (!disabled) this.updateControls();
  }

  private setStatus(message: string) {
    const status = this.root.querySelector<HTMLElement>('[data-status]');
    if (status) status.textContent = message;
  }

  private get viewport() {
    return this.root.querySelector<HTMLElement>('.viewport');
  }

  private handlePointerDown = (event: PointerEvent) => {
    if (event.button !== 0 || !this.viewport) return;
    this.pointerId = event.pointerId;
    this.pointerOrigin = {x: event.clientX, y: event.clientY};
    this.panOrigin = {x: this.panX, y: this.panY};
    this.viewport.setPointerCapture(event.pointerId);
    this.viewport.dataset.dragging = 'true';
  };

  private handlePointerMove = (event: PointerEvent) => {
    if (event.pointerId !== this.pointerId) return;
    this.panX = this.panOrigin.x + event.clientX - this.pointerOrigin.x;
    this.panY = this.panOrigin.y + event.clientY - this.pointerOrigin.y;
    this.applyTransform();
  };

  private handlePointerUp = (event: PointerEvent) => {
    if (event.pointerId !== this.pointerId || !this.viewport) return;
    this.pointerId = null;
    this.viewport.dataset.dragging = 'false';
  };

  private handleWheel = (event: WheelEvent) => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    this.zoomBy(event.deltaY < 0 ? SCALE_STEP : -SCALE_STEP);
  };

  private handleViewportKeydown = (event: KeyboardEvent) => {
    const movement: Record<string, [number, number]> = {
      ArrowUp: [0, PAN_STEP],
      ArrowDown: [0, -PAN_STEP],
      ArrowLeft: [PAN_STEP, 0],
      ArrowRight: [-PAN_STEP, 0]
    };
    if (movement[event.key]) {
      event.preventDefault();
      this.panX += movement[event.key][0];
      this.panY += movement[event.key][1];
      this.applyTransform();
      return;
    }
    if (event.key === '+' || event.key === '=') {
      event.preventDefault();
      this.zoomBy(SCALE_STEP);
    } else if (event.key === '-') {
      event.preventDefault();
      this.zoomBy(-SCALE_STEP);
    } else if (event.key === '0') {
      event.preventDefault();
      this.resetView();
    }
  };

  private async toggleFullscreen() {
    if (document.fullscreenElement === this) {
      await document.exitFullscreen();
      return;
    }
    if (this.dataset.expanded === 'true') {
      this.closeExpandedFallback();
      return;
    }

    try {
      if (!this.requestFullscreen) throw new Error('Fullscreen API is unavailable.');
      await this.requestFullscreen();
    } catch {
      this.previousBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      this.dataset.expanded = 'true';
      this.updateFullscreenControl(true);
    }
  }

  private closeExpandedFallback() {
    if (this.dataset.expanded !== 'true') return;
    delete this.dataset.expanded;
    document.body.style.overflow = this.previousBodyOverflow;
    this.updateFullscreenControl(false);
  }

  private handleFullscreenChange = () => {
    this.updateFullscreenControl(document.fullscreenElement === this);
  };

  private handleDocumentKeydown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && this.dataset.expanded === 'true') {
      this.closeExpandedFallback();
    }
  };

  private updateFullscreenControl(expanded: boolean) {
    const button = this.root.querySelector<HTMLButtonElement>('[data-action="fullscreen"]');
    const enterIcon = this.root.querySelector<SVGElement>('[data-icon="enter"]');
    const exitIcon = this.root.querySelector<SVGElement>('[data-icon="exit"]');
    const tooltip = button?.querySelector<HTMLElement>('.tooltip');
    const label = expanded ? '退出全屏' : '全屏查看';
    if (button) button.setAttribute('aria-label', label);
    enterIcon?.toggleAttribute('hidden', expanded);
    exitIcon?.toggleAttribute('hidden', !expanded);
    if (tooltip) tooltip.textContent = label;
  }
}

if (!customElements.get('flow-diagram')) {
  customElements.define('flow-diagram', FlowDiagram);
}
