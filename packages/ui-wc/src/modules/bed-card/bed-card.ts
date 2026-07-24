import {LitElement, css, html, nothing} from 'lit';
import {customElement, property, state} from 'lit/decorators.js';
import type {
  BedCardCopyDetail,
  BedCardDragDetail,
  BedCardPatientNumberMode,
  BedCardRecord,
  BedCardRoomType,
  BedCardSelectedDetail
} from './bed-card.types.js';

const MALE_IMAGE = new URL('../../assets/bed-card/img-card-man.png', import.meta.url).href;
const FEMALE_IMAGE = new URL('../../assets/bed-card/img-card-women.png', import.meta.url).href;
const FREE_BED_IMAGE = new URL('../../assets/bed-card/img-free-beds.png', import.meta.url).href;
const TIMEOUT_IMAGE = new URL('../../assets/bed-card/24.svg', import.meta.url).href;

type CopyState = 'idle' | 'success' | 'error';

@customElement('emis-bed-card')
export class EmisBedCard extends LitElement {
  static styles = css`
    :host {
      display: inline-block;
      width: 240px;
      margin: 0 0 15px 15px;
      color: #303133;
      font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
      vertical-align: top;
    }

    * { box-sizing: border-box; }

    article {
      display: flex;
      width: 240px;
      height: 180px;
      flex-direction: column;
      overflow: hidden;
      border: 1px solid #dcdfe6;
      border-radius: 4px;
      background: #fff;
      box-shadow: 0 2px 8px rgba(0, 0, 0, .08);
      cursor: pointer;
      user-select: none;
      transition: border-color 140ms ease, box-shadow 140ms ease, transform 140ms ease;
    }

    article:hover {
      border-color: #7eb1bf;
      box-shadow: 0 3px 8px rgba(37, 95, 110, .16);
      transform: translateY(-1px);
    }
    article:focus-within { outline: 2px solid rgba(64, 158, 255, .35); outline-offset: 2px; }

    article.active {
      border: 2px solid #16869a;
      box-shadow: 0 0 0 2px rgba(22, 134, 154, .18);
    }

    article.active .card-header {
      color: #173e4b;
      background: #d9eef2;
    }

    .card-header {
      display: flex;
      min-height: 38px;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 15px;
      background: #e1f0ff;
      font-size: 12px;
    }

    .bed-number {
      min-width: 0;
      overflow: hidden;
      border: 0;
      padding: 0;
      color: inherit;
      background: transparent;
      cursor: copy;
      font: inherit;
      font-weight: 700;
      text-align: left;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .header-metrics { display: flex; flex: 0 0 auto; align-items: center; gap: 4px; }

    .metric {
      display: inline-flex;
      min-width: 18px;
      height: 18px;
      align-items: center;
      justify-content: center;
      border-radius: 3px;
      color: #fff;
      font-size: 10px;
      line-height: 1;
    }

    .metric-nursing { background: #e6a23c; }
    .metric-document { background: #67c23a; }

    .elapsed { white-space: nowrap; }
    .elapsed.exceeded { color: #d81e06; font-weight: 750; }
    article.active .elapsed.exceeded { color: #b42318; }

    .timeout {
      display: inline-flex;
      width: 30px;
      height: 18px;
      align-items: center;
      justify-content: center;
      border-radius: 3px;
      color: #fff;
      background: #d81e06;
      font-size: 10px;
      font-weight: 750;
    }

    .timeout img { width: 18px; height: 18px; filter: brightness(0) invert(1); }

    .card-body {
      position: relative;
      height: 140px;
      padding: 6px 15px;
      background: var(--bed-card-body-bg, #fff);
      font-size: 12px;
      line-height: 25px;
    }

    .card-body::after {
      position: absolute;
      right: 0;
      bottom: 0;
      left: 0;
      height: 2px;
      content: "";
      background: var(--bed-card-priority, transparent);
    }

    .free-bed {
      display: grid;
      height: 100%;
      place-items: center;
    }

    .free-bed img { width: 64px; height: 62px; object-fit: contain; }

    .patient-summary {
      position: relative;
      height: 46px;
      padding-left: 36px;
      line-height: 22px;
    }

    .patient-summary img {
      position: absolute;
      top: 0;
      left: -8px;
      width: 38px;
      height: 38px;
      object-fit: contain;
    }

    .patient-name,
    .single-line {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .triage-popover {
      position: absolute;
      top: 42px;
      left: 0;
      z-index: 2;
      display: none;
      width: 230px;
      padding: 9px 11px;
      border: 1px solid #dcdfe6;
      border-radius: 4px;
      color: #606266;
      background: #fff;
      box-shadow: 0 4px 14px rgba(0, 0, 0, .14);
      font-size: 12px;
      line-height: 22px;
      pointer-events: none;
    }

    .patient-summary:hover .triage-popover,
    .patient-summary:focus-within .triage-popover { display: block; }

    .triage-title { margin-bottom: 3px; color: #303133; font-weight: 700; }

    .priority-one { --bed-card-body-bg: #fdebe9; --bed-card-priority: #ff6957; }
    .priority-two { --bed-card-body-bg: #ffebd5; --bed-card-priority: #ff971f; }
    .priority-three { --bed-card-body-bg: #fefbcf; --bed-card-priority: #fef017; }
    .priority-four { --bed-card-body-bg: #dffbcd; --bed-card-priority: #89d05c; }

    .copy-status {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
    }

    @media (prefers-reduced-motion: reduce) {
      article { transition: none; }
    }
  `;

  @property({attribute: false})
  bed: BedCardRecord = {};

  @property({type: Boolean, reflect: true})
  active = false;

  @property({type: String, attribute: 'patient-number-id'})
  patientNumberId: BedCardPatientNumberMode = '0';

  @property({type: String, reflect: true})
  roomType: BedCardRoomType = 'rescue';

  @property({type: Boolean, attribute: 'enable-drag'})
  enableDrag = true;

  @property({type: Number})
  index = 0;

  @state()
  private copyState: CopyState = 'idle';

  public getBedKey(): string {
    return this.getValue('bedid') || this.getValue('emgSeq') || String(this.index);
  }

  public isOccupied(): boolean {
    const sequence = this.bed.emgSeq;
    return sequence !== null && sequence !== undefined && String(sequence).trim() !== '';
  }

  public getPriorityClass(): string {
    switch (String(this.bed.emgDepCod ?? '')) {
      case '0': return 'priority-one';
      case '1': return 'priority-two';
      case '2': return 'priority-three';
      case '3':
      case '4': return 'priority-four';
      default: return '';
    }
  }

  public getTimeUnit(): string {
    return this.roomType === 'observation' ? '小时' : '分钟';
  }

  public hasOvertimeAlert(): boolean {
    const flag = this.roomType === 'resuscitation' ? this.bed.outTime : this.bed.max24hzlflag;
    return String(flag ?? '') === '1';
  }

  public getVisiblePatientNumbers(): Array<{label: string; value: string}> {
    const mode = String(this.patientNumberId);
    const numbers: Array<{label: string; value: string}> = [];
    if (mode === '2' || mode === '3') numbers.push({label: '病案号', value: this.formatValue('binganhao')});
    if (mode === '1' || mode === '3') numbers.push({label: '住院号', value: this.formatValue('sqlInpatientNum')});
    return numbers;
  }

  public async copyVisitCard(): Promise<boolean> {
    const visitCard = this.getValue('vstCad');
    if (!visitCard) return false;

    const copied = await this.copyText(visitCard);
    this.copyState = copied ? 'success' : 'error';
    const detail: BedCardCopyDetail = {bed: this.bed, visitCard};
    this.dispatchEvent(new CustomEvent(copied ? 'emis-bed-copy-success' : 'emis-bed-copy-error', {
      bubbles: true,
      composed: true,
      detail
    }));
    return copied;
  }

  private getValue(field: string): string {
    const value = this.bed[field];
    return value === null || value === undefined ? '' : String(value);
  }

  private formatValue(field: string): string {
    return this.getValue(field) || '/';
  }

  private getPatientImage(): string {
    return Number(this.bed.sexNam) === 0 ? MALE_IMAGE : FEMALE_IMAGE;
  }

  private getGenderLabel(): string {
    return Number(this.bed.sexNam) === 0 ? '男' : '女';
  }

  private getSelectedDetail(): BedCardSelectedDetail {
    return {bed: this.bed, index: this.index, key: this.getBedKey()};
  }

  private emitDragDetail(name: string, event: DragEvent): void {
    const detail: BedCardDragDetail = this.getSelectedDetail();
    this.dispatchEvent(new CustomEvent(name, {
      bubbles: true,
      composed: true,
      detail: {...detail, nativeEvent: event}
    }));
  }

  private async copyText(value: string): Promise<boolean> {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(value);
        return true;
      } catch {
        // Continue with the compatibility path for non-secure local hosts.
      }
    }

    if (typeof document === 'undefined') return false;
    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand('copy');
    textarea.remove();
    return copied;
  }

  private handleCardClick(): void {
    this.dispatchEvent(new CustomEvent('emis-bed-selected', {
      bubbles: true,
      composed: true,
      detail: this.getSelectedDetail()
    }));
  }

  private handleCardKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    this.handleCardClick();
  }

  private handleCopyClick(event: MouseEvent): void {
    event.stopPropagation();
    void this.copyVisitCard();
  }

  private handleDragStart(event: DragEvent): void {
    if (!this.enableDrag || !this.isOccupied()) {
      event.preventDefault();
      return;
    }
    event.dataTransfer?.setData('text/plain', this.getBedKey());
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
    this.emitDragDetail('emis-bed-drag-start', event);
  }

  private handleDragOver(event: DragEvent): void {
    if (!this.enableDrag) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    this.emitDragDetail('emis-bed-drag-over', event);
  }

  private handleDrop(event: DragEvent): void {
    if (!this.enableDrag) return;
    event.preventDefault();
    this.dispatchEvent(new CustomEvent('emis-bed-drop', {
      bubbles: true,
      composed: true,
      detail: {...this.getSelectedDetail(), sourceKey: event.dataTransfer?.getData('text/plain') || ''}
    }));
  }

  private renderTriagePopover() {
    return html`
      <div class="triage-popover" role="tooltip">
        <div class="triage-title">分诊信息</div>
        <div>预检时间：${this.formatValue('emgDat')}</div>
        <div>分诊护士：${this.formatValue('preUsrNam')}</div>
        <div>急诊科室：${this.formatValue('emgFkCodName')}</div>
        <div>初步印象：${this.formatValue('preDgnCod')}</div>
        <div>医生诊断：${this.formatValue('hisYsZd')}</div>
      </div>
    `;
  }

  private renderPatient() {
    const numbers = this.getVisiblePatientNumbers();
    return html`
      <div class="patient-summary" tabindex="0">
        <img src=${this.getPatientImage()} alt=${this.getGenderLabel()} draggable="false" />
        <div class="patient-name">${this.formatValue('cstNam')}（${this.getGenderLabel()}）${this.formatValue('age')}</div>
        <div class="single-line">就诊卡号：${this.formatValue('vstCad')}</div>
        ${this.renderTriagePopover()}
      </div>
      <div class="single-line">初步印象：${this.formatValue('preDgnCod')}</div>
      <div class="single-line">医生诊断：${this.formatValue('hisYsZd')}</div>
      ${numbers.map(number => html`<div class="single-line">${number.label}：${number.value}</div>`)}
    `;
  }

  private renderBody() {
    return this.isOccupied()
      ? this.renderPatient()
      : html`<div class="free-bed"><img src=${FREE_BED_IMAGE} alt="空闲床位" draggable="false" /></div>`;
  }

  protected render() {
    const time = this.getValue('timeHour');
    const timeExceeded = Number(time) >= 72;
    const draggable = this.enableDrag && this.isOccupied();
    return html`
      <article
        class=${`${this.getPriorityClass()}${this.active ? ' active' : ''}`}
        ?draggable=${draggable}
        @click=${this.handleCardClick}
        @keydown=${this.handleCardKeydown}
        @dragstart=${this.handleDragStart}
        @dragover=${this.handleDragOver}
        @drop=${this.handleDrop}
        role="listitem"
        tabindex="0"
        aria-selected=${this.active ? 'true' : 'false'}
        aria-label=${`床位 ${this.formatValue('bedNum')}`}
      >
        <header class="card-header">
          <button class="bed-number" type="button" title="复制就诊卡号" @click=${this.handleCopyClick}>
            ${this.formatValue('bedNum')}
          </button>
          <div class="header-metrics">
            <span class="metric metric-nursing" title="护理数量">${this.formatValue('hlNum')}</span>
            <span class="metric metric-document" title="文书数量">${this.formatValue('wsNum')}</span>
            <span class=${`elapsed ${timeExceeded ? 'exceeded' : ''}`}>
              ${time || '/'} ${this.getTimeUnit()}
            </span>
            ${this.hasOvertimeAlert()
              ? html`<span class="timeout" title="超 24 小时留抢滞留"><img src=${TIMEOUT_IMAGE} alt="超时" /></span>`
              : nothing}
          </div>
        </header>
        <div class="card-body">
          ${this.renderBody()}
          <span class="copy-status" aria-live="polite">${this.copyState === 'success' ? '就诊卡号复制成功' : ''}</span>
        </div>
      </article>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'emis-bed-card': EmisBedCard;
  }
}
