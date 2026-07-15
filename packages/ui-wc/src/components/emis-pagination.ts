import {LitElement, css, html} from 'lit';
import {customElement, property} from 'lit/decorators.js';
import type {PaginationConfig} from './legacy-control.types.js';

@customElement('emis-pagination')
export class EmisPagination extends LitElement {
  static styles = css`
    :host { display: block; color: #172033; font: 13px/1.4 Inter, ui-sans-serif, system-ui, sans-serif; }
    nav { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 6px; min-height: 32px; }
    button, select, input { box-sizing: border-box; min-height: 30px; border: 1px solid #cbd5e1; border-radius: 3px; background: #fff; color: inherit; font: inherit; }
    button { min-width: 30px; padding: 0 8px; cursor: pointer; }
    button:hover:not(:disabled), button.active { border-color: #0f766e; color: #0f766e; background: #f0fdfa; }
    button:disabled { cursor: not-allowed; opacity: .5; }
    select { padding: 0 24px 0 7px; }
    input { width: 52px; padding: 0 6px; }
    .total { color: #64748b; white-space: nowrap; }
    .ellipsis { padding: 0 2px; color: #94a3b8; }
    @media (max-width: 540px) { nav { justify-content: flex-start; } .total { flex-basis: 100%; } }
  `;

  @property({attribute: false}) pageConfig: PaginationConfig = {total: 0, currentPage: 1, pageSize: 15};
  @property({attribute: false}) pageSizes: number[] = [15, 30, 60, 100];
  @property({attribute: 'pager-count', type: Number}) pagerCount = 7;
  @property({attribute: 'layout'}) layout = 'total, sizes, prev, pager, next, jumper';
  @property({attribute: 'small', type: Boolean}) small = false;
  @property({attribute: 'background', type: Boolean}) background = true;
  @property({attribute: 'hide-when-empty', type: Boolean}) hideWhenEmpty = false;

  private currentPage() {
    return Math.max(1, this.pageConfig.currentPage ?? this.pageConfig.pageNum ?? 1);
  }

  private maxPage() {
    return Math.max(1, Math.ceil(Math.max(0, this.pageConfig.total) / Math.max(1, this.pageConfig.pageSize)));
  }

  private setPage(page: number) {
    const currentPage = Math.min(this.maxPage(), Math.max(1, page));
    if (currentPage === this.currentPage()) return;
    this.emitChange({...this.pageConfig, currentPage, pageNum: this.pageConfig.pageNum === undefined ? undefined : currentPage}, 'page');
  }

  private setPageSize(event: Event) {
    const pageSize = Number((event.target as HTMLSelectElement).value);
    this.emitChange({...this.pageConfig, pageSize}, 'size');
  }

  private setJumpPage(event: Event) {
    if ((event as KeyboardEvent).key !== 'Enter') return;
    const page = Number((event.target as HTMLInputElement).value);
    if (Number.isFinite(page)) this.setPage(page);
  }

  private emitChange(config: PaginationConfig, reason: 'page' | 'size') {
    this.pageConfig = config;
    const detail = {pageConfig: config, reason};
    this.dispatchEvent(new CustomEvent('emis-pagination-change', {bubbles: true, composed: true, detail}));
    this.dispatchEvent(new CustomEvent(reason === 'page' ? 'emis-turning-page' : 'emis-turning-size', {
      bubbles: true,
      composed: true,
      detail: {value: reason === 'page' ? config.currentPage : config.pageSize, pageConfig: config}
    }));
  }

  private pageNumbers() {
    const total = this.maxPage();
    const count = Math.max(3, this.pagerCount | 0);
    if (total <= count) return Array.from({length: total}, (_, index) => index + 1);
    const half = Math.floor(count / 2);
    let start = Math.max(1, this.currentPage() - half);
    start = Math.min(start, total - count + 1);
    return Array.from({length: count}, (_, index) => start + index);
  }

  render() {
    if (this.hideWhenEmpty && this.pageConfig.total <= 0) return html``;
    const page = this.currentPage();
    const totalPages = this.maxPage();
    const show = (name: string) => this.layout.split(',').map(item => item.trim()).includes(name);
    return html`
      <nav aria-label="分页">
        ${show('total') ? html`<span class="total">共 ${this.pageConfig.total} 条</span>` : ''}
        ${show('sizes') ? html`<select aria-label="每页条数" .value=${String(this.pageConfig.pageSize)} @change=${this.setPageSize}>${this.pageSizes.map(size => html`<option value=${size}>${size} 条/页</option>`)}</select>` : ''}
        ${show('prev') ? html`<button type="button" aria-label="上一页" ?disabled=${page <= 1} @click=${() => this.setPage(page - 1)}>‹</button>` : ''}
        ${show('pager') ? this.pageNumbers().map(number => html`<button type="button" class=${number === page ? 'active' : ''} aria-current=${number === page ? 'page' : 'false'} @click=${() => this.setPage(number)}>${number}</button>`) : ''}
        ${show('next') ? html`<button type="button" aria-label="下一页" ?disabled=${page >= totalPages} @click=${() => this.setPage(page + 1)}>›</button>` : ''}
        ${show('jumper') ? html`<input type="number" min="1" max=${totalPages} aria-label="跳转页码" @keydown=${this.setJumpPage} />` : ''}
      </nav>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'emis-pagination': EmisPagination;
  }
}
