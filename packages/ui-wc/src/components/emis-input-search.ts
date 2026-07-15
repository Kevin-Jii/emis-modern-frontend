import {LitElement, css, html} from 'lit';
import {customElement, property, state} from 'lit/decorators.js';
import type {SearchPageConfig, SearchResult} from './legacy-control.types.js';
import {valueKey} from './legacy-control.types.js';

@customElement('emis-input-search')
export class EmisInputSearch extends LitElement {
  static styles = css`
    :host { display: inline-block; position: relative; min-width: 220px; color: #172033; font: 13px/1.4 Inter, ui-sans-serif, system-ui, sans-serif; }
    .control { display: flex; align-items: center; gap: 4px; }
    input { box-sizing: border-box; width: 100%; min-height: 32px; border: 1px solid #cbd5e1; border-radius: 3px; padding: 0 30px 0 9px; color: inherit; font: inherit; }
    input:focus { outline: 2px solid rgba(15, 118, 110, .25); outline-offset: 1px; border-color: #0f766e; }
    input:disabled { cursor: not-allowed; background: #f1f5f9; color: #94a3b8; }
    .clear { position: absolute; right: 5px; top: 3px; min-width: 26px; min-height: 26px; border: 0; background: transparent; color: #64748b; cursor: pointer; }
    .panel { position: absolute; z-index: 10; top: calc(100% + 4px); left: 0; width: max(100%, 320px); max-height: 330px; overflow: auto; border: 1px solid #dbe3ec; border-radius: 3px; background: #fff; box-shadow: 0 8px 22px rgba(15, 23, 42, .12); }
    .state { padding: 12px; color: #64748b; }
    .row { display: block; width: 100%; border: 0; border-bottom: 1px solid #f1f5f9; background: #fff; color: inherit; cursor: pointer; padding: 9px 11px; text-align: left; font: inherit; }
    .row:hover, .row.active { background: #f0fdfa; color: #0f766e; }
    .row.disabled { cursor: not-allowed; color: #94a3b8; background: #f8fafc; }
    .pagination { display: flex; justify-content: flex-end; gap: 4px; padding: 6px; border-top: 1px solid #eef2f7; }
    .pagination button { min-width: 27px; border: 1px solid #cbd5e1; border-radius: 3px; background: #fff; cursor: pointer; }
  `;

  @property({attribute: false}) inputValue = '';
  @property({attribute: false}) items: Record<string, unknown>[] = [];
  @property({attribute: 'is-search', type: Boolean}) isSearch = false;
  @property({attribute: 'is-pagination', type: Boolean}) isPagination = false;
  @property({attribute: 'row-key'}) rowKey = 'id';
  @property({attribute: 'label-field'}) labelField = '';
  @property({attribute: 'placeholder'}) placeholder = '请输入';
  @property({attribute: 'width'}) width = '';
  @property({attribute: 'op-status', type: Boolean}) opStatus = false;
  @property({attribute: 'readonly', type: Boolean}) readonly = false;
  @property({attribute: 'clearable', type: Boolean}) clearable = false;
  @property({attribute: false}) pageConfig: SearchPageConfig = {total: 0, pageNum: 1, pageSize: 30};
  @property({attribute: false}) debounce = 300;
  @state() private open = false;
  @state() private loading = false;
  @state() private currentRowKey = '';
  @state() private searchCondition = '';
  private timer?: number;

  connectedCallback() {
    super.connectedCallback();
    this.addEventListener('focusout', this.handleFocusOut);
  }

  disconnectedCallback() {
    this.removeEventListener('focusout', this.handleFocusOut);
    if (this.timer) window.clearTimeout(this.timer);
    super.disconnectedCallback();
  }

  private handleFocusOut = () => {
    window.setTimeout(() => {
      if (!this.matches(':focus-within')) this.open = false;
    }, 40);
  };

  private handleInput = (event: Event) => {
    this.inputValue = (event.target as HTMLInputElement).value;
    this.dispatchEvent(new CustomEvent('emis-input-change', {bubbles: true, composed: true, detail: {value: this.inputValue}}));
    if (!this.isSearch) {
      this.open = this.items.length > 0;
      return;
    }
    if (this.timer) window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.querySearch(), this.debounce);
  };

  querySearch(condition = this.inputValue) {
    if (condition !== this.inputValue) this.inputValue = condition;
    if (!condition) {
      this.open = false;
      this.loading = false;
      return;
    }
    this.open = true;
    this.loading = true;
    this.searchCondition = condition;
    this.currentRowKey = '';
    this.pageConfig = {...this.pageConfig, pageNum: 1};
    const detail = {
      condition: this.searchCondition,
      config: this.pageConfig,
      resolve: (response?: SearchResult) => this.setSearchResponse(response)
    };
    this.dispatchEvent(new CustomEvent('emis-query-search', {bubbles: true, composed: true, detail}));
  }

  setSearchResponse(response?: SearchResult) {
    this.items = response?.data ?? [];
    this.pageConfig = {...this.pageConfig, total: response?.page?.total ?? this.items.length};
    this.loading = false;
    this.open = true;
  }

  setItems(items: Record<string, unknown>[], total = items.length) {
    this.items = items;
    this.pageConfig = {...this.pageConfig, total};
    this.loading = false;
    this.open = true;
  }

  focusInput() {
    this.shadowRoot?.querySelector<HTMLInputElement>('input')?.focus();
  }

  setCurrentRowKey(row: Record<string, unknown>) {
    this.currentRowKey = valueKey(row[this.rowKey] as string | number | boolean | null | undefined);
  }

  private displayValue(row: Record<string, unknown>) {
    const field = this.labelField || this.rowKey;
    const value = row[field] ?? row.info ?? row.name ?? row.label ?? '';
    return value === null || value === undefined ? '' : String(value);
  }

  private selectRow(row: Record<string, unknown> | null) {
    if (!row || row.__disabled || row.disabled) {
      this.inputValue = '';
      this.dispatchEvent(new CustomEvent('emis-select-row', {bubbles: true, composed: true, detail: {row: null}}));
      this.open = false;
      return;
    }
    this.inputValue = this.displayValue(row);
    this.currentRowKey = valueKey(row[this.rowKey] as string | number | boolean | null | undefined);
    this.open = false;
    this.dispatchEvent(new CustomEvent('emis-input-change', {bubbles: true, composed: true, detail: {value: this.inputValue}}));
    this.dispatchEvent(new CustomEvent('emis-select-row', {bubbles: true, composed: true, detail: {row, value: this.inputValue}}));
  }

  private moveSelection(direction: 1 | -1) {
    if (!this.open || !this.items.length) return;
    const enabled = this.items.filter(row => !row.__disabled && !row.disabled);
    if (!enabled.length) return;
    const index = enabled.findIndex(row => valueKey(row[this.rowKey] as string | number | boolean | null | undefined) === this.currentRowKey);
    const next = enabled[(index + direction + enabled.length) % enabled.length];
    this.setCurrentRowKey(next);
  }

  private handleKeydown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown') { event.preventDefault(); this.moveSelection(1); }
    if (event.key === 'ArrowUp') { event.preventDefault(); this.moveSelection(-1); }
    if (event.key === 'Enter') {
      event.preventDefault();
      const row = this.items.find(item => valueKey(item[this.rowKey] as string | number | boolean | null | undefined) === this.currentRowKey);
      this.selectRow(row ?? null);
    }
    if (event.key === 'Escape') this.open = false;
  };

  private clear() {
    this.inputValue = '';
    this.open = false;
    this.dispatchEvent(new CustomEvent('emis-input-change', {bubbles: true, composed: true, detail: {value: ''}}));
    this.dispatchEvent(new CustomEvent('emis-select-row', {bubbles: true, composed: true, detail: {row: null}}));
  }

  private changePage(page: number) {
    const maxPage = Math.max(1, Math.ceil(this.pageConfig.total / this.pageConfig.pageSize));
    this.pageConfig = {...this.pageConfig, pageNum: Math.max(1, Math.min(maxPage, page))};
    this.loading = true;
    const detail = {condition: this.searchCondition, config: this.pageConfig, resolve: (response?: SearchResult) => this.setSearchResponse(response)};
    this.dispatchEvent(new CustomEvent('emis-query-search', {bubbles: true, composed: true, detail}));
  }

  render() {
    const width = this.width ? `width:${this.width};` : '';
    const pageCount = Math.max(1, Math.ceil(this.pageConfig.total / this.pageConfig.pageSize));
    return html`
      <div class="control" style=${width}>
        <input .value=${this.inputValue} placeholder=${this.placeholder} ?disabled=${this.opStatus} ?readonly=${this.readonly} @input=${this.handleInput} @focus=${() => { if (this.items.length) this.open = true; }} @keydown=${this.handleKeydown} />
        ${this.clearable && this.inputValue ? html`<button class="clear" type="button" aria-label="清空" @click=${this.clear}>×</button>` : ''}
      </div>
      ${this.open ? html`
        <div class="panel" role="listbox">
          ${this.loading ? html`<div class="state">正在加载</div>` : this.items.length ? this.items.map(row => {
            const key = valueKey(row[this.rowKey] as string | number | boolean | null | undefined);
            return html`<button class=${`row ${key === this.currentRowKey ? 'active' : ''} ${row.__disabled || row.disabled ? 'disabled' : ''}`} type="button" ?disabled=${Boolean(row.__disabled || row.disabled)} @click=${() => this.selectRow(row)}>${this.displayValue(row)}<slot name=${`row-${key}`}></slot></button>`;
          }) : html`<div class="state">暂无数据</div>`}
          ${this.isPagination && pageCount > 1 ? html`<div class="pagination"><button type="button" ?disabled=${this.pageConfig.pageNum <= 1} @click=${() => this.changePage(this.pageConfig.pageNum - 1)}>‹</button><span>${this.pageConfig.pageNum}/${pageCount}</span><button type="button" ?disabled=${this.pageConfig.pageNum >= pageCount} @click=${() => this.changePage(this.pageConfig.pageNum + 1)}>›</button></div>` : ''}
        </div>
      ` : ''}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'emis-input-search': EmisInputSearch;
  }
}
