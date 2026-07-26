import {LitElement, css, html} from 'lit';
import {customElement, property, state} from 'lit/decorators.js';
import './bed-card.js';
import type {
  BedCardDropDetail,
  BedCardPatientNumberMode,
  BedCardRecord,
  BedCardRoomType,
  BedCardSelectedDetail
} from './bed-card.types.js';

@customElement('emis-bed-card-list')
export class EmisBedCardList extends LitElement {
  static styles = css`
    :host {
      display: block;
      min-width: 0;
      color: #303133;
      font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }

    .card-list {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(270px, 100%), 1fr));
      align-content: flex-start;
      gap: 10px;
    }

    .empty-state {
      display: grid;
      min-height: 180px;
      width: 100%;
      place-items: center;
      border: 1px dashed #dcdfe6;
      color: #909399;
      background: #fff;
      font-size: 13px;
    }

    @media (max-width: 680px) {
      .card-list { grid-template-columns: 1fr; }
    }
  `;

  @property({attribute: false})
  beds: BedCardRecord[] = [];

  @property({type: String, reflect: true})
  roomType: BedCardRoomType = 'rescue';

  @property({type: String, attribute: 'patient-number-id'})
  patientNumberId: BedCardPatientNumberMode = '0';

  @property({type: String, attribute: 'active-bed-id'})
  activeBedId = '';

  @property({type: Boolean, attribute: 'enable-drag'})
  enableDrag = true;

  @property({type: Boolean, attribute: 'show-empty-state'})
  showEmptyState = false;

  @state()
  private draggedBedKey = '';

  public getBedKey(bed: BedCardRecord, index: number): string {
    return this.getValue(bed, 'bedid') || this.getValue(bed, 'emgSeq') || String(index);
  }

  public getOccupiedBeds(): BedCardRecord[] {
    return this.beds.filter(bed => this.isOccupied(bed));
  }

  public selectBed(key: string): BedCardRecord | undefined {
    const index = this.beds.findIndex((bed, itemIndex) => this.getBedKey(bed, itemIndex) === key);
    if (index < 0) return undefined;
    this.activeBedId = key;
    const detail: BedCardSelectedDetail = {bed: this.beds[index], index, key};
    this.dispatchEvent(new CustomEvent('emis-bed-selected', {bubbles: true, composed: true, detail}));
    return this.beds[index];
  }

  public clearSelection(): void {
    this.activeBedId = '';
  }

  private getValue(bed: BedCardRecord, field: string): string {
    const value = bed[field];
    return value === null || value === undefined ? '' : String(value);
  }

  private isOccupied(bed: BedCardRecord): boolean {
    const sequence = bed.emgSeq;
    return sequence !== null && sequence !== undefined && String(sequence).trim() !== '';
  }

  private isActive(bed: BedCardRecord, index: number): boolean {
    return this.activeBedId !== '' && this.getBedKey(bed, index) === this.activeBedId;
  }

  private handleCardSelected(event: Event): void {
    event.stopPropagation();
    const detail = (event as CustomEvent<BedCardSelectedDetail>).detail;
    this.activeBedId = detail.key;
    this.dispatchEvent(new CustomEvent('emis-bed-selected', {
      bubbles: true,
      composed: true,
      detail
    }));
  }

  private handleDragStart(event: Event): void {
    event.stopPropagation();
    const detail = (event as CustomEvent<BedCardSelectedDetail>).detail;
    this.draggedBedKey = detail.key;
    this.dispatchEvent(new CustomEvent('emis-bed-drag-start', {
      bubbles: true,
      composed: true,
      detail
    }));
  }

  private handleDragOver(event: Event): void {
    event.stopPropagation();
    const detail = (event as CustomEvent<BedCardSelectedDetail>).detail;
    if (!this.draggedBedKey || this.draggedBedKey === detail.key) return;
    this.dispatchEvent(new CustomEvent('emis-bed-drag-over', {
      bubbles: true,
      composed: true,
      detail
    }));
  }

  private handleDrop(event: Event): void {
    event.stopPropagation();
    const detail = (event as CustomEvent<BedCardSelectedDetail & {sourceKey?: string}>).detail;
    const sourceKey = detail.sourceKey || this.draggedBedKey;
    const targetKey = detail.key;
    const sourceIndex = this.beds.findIndex((bed, index) => this.getBedKey(bed, index) === sourceKey);
    const targetIndex = this.beds.findIndex((bed, index) => this.getBedKey(bed, index) === targetKey);
    this.draggedBedKey = '';
    if (sourceIndex < 0 || targetIndex < 0 || sourceKey === targetKey) return;

    const dropDetail: BedCardDropDetail = {
      sourceBed: this.beds[sourceIndex],
      sourceIndex,
      sourceKey,
      targetBed: this.beds[targetIndex],
      targetIndex,
      targetKey
    };
    this.dispatchEvent(new CustomEvent('emis-bed-drop', {
      bubbles: true,
      composed: true,
      detail: dropDetail
    }));
  }

  private renderCards() {
    return this.beds.map((bed, index) => html`
      <emis-bed-card
        .bed=${bed}
        .index=${index}
        .active=${this.isActive(bed, index)}
        .roomType=${this.roomType}
        .patientNumberId=${this.patientNumberId}
        .enableDrag=${this.enableDrag}
        @emis-bed-selected=${this.handleCardSelected}
        @emis-bed-drag-start=${this.handleDragStart}
        @emis-bed-drag-over=${this.handleDragOver}
        @emis-bed-drop=${this.handleDrop}
      ></emis-bed-card>
    `);
  }

  protected render() {
    return html`
      <div class="card-list" role="list">
        ${this.beds.length > 0
          ? this.renderCards()
          : this.showEmptyState
            ? html`<div class="empty-state">暂无床位数据</div>`
            : ''}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'emis-bed-card-list': EmisBedCardList;
  }
}
