// Inline structured-field atom node for the EMR editor (HmEditor-style data
// elements embedded in the body). A field node is the in-text projection of
// fieldValues[key]: blue placeholder "[字段名]" while empty, blue value text
// once filled. Saved contentHtml carries
//   <span data-field-key="..." data-field-label="..." data-field-type="..."
//         class="emr-field is-filled">显示值</span>
// so the server PDF pipeline can print the display text as-is and can also
// re-compose from fieldValues by key. Template bodyHtml keeps the canonical
// {{field.<key>}} placeholder; composition converts it to this node.
import {Node as TiptapNode, mergeAttributes} from '@tiptap/core';
import {fieldDisplayValue, isFieldEmpty, type DocumentFieldDef, type FieldValues} from './document-schema';

export const DOCUMENT_FIELD_NODE = 'documentField';
export const FIELD_PLACEHOLDER_PATTERN = /\{\{\s*field\.([\w-]+)\s*\}\}/g;

export type DocumentFieldNodeAttributes = {
  fieldKey: string;
  label: string;
  fieldType: string;
  display: string;
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"]/g, character => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[character] || character));
}

export function fieldNodeDisplay(field: Pick<DocumentFieldDef, 'label'>, display: string) {
  return display.trim() ? display : `[${field.label}]`;
}

/** HTML for one field node; used when composing / inserting outside TipTap. */
export function fieldNodeHtml(field: Pick<DocumentFieldDef, 'key' | 'label' | 'type'>, display = '') {
  const filled = Boolean(display.trim());
  return `<span data-field-key="${escapeHtml(field.key)}" data-field-label="${escapeHtml(field.label)}"`
    + ` data-field-type="${escapeHtml(field.type)}" contenteditable="false"`
    + ` class="emr-field ${filled ? 'is-filled' : 'is-empty'}">${escapeHtml(fieldNodeDisplay(field, display))}</span>`;
}

/**
 * Convert {{field.<key>}} placeholders in an HTML string to field nodes.
 * Unknown keys still become nodes labelled by key (definitions may arrive
 * later from bootstrap); syncFieldNodeHtml fills in label/type/display.
 */
export function replaceFieldPlaceholdersInHtml(
  html: string,
  fields: DocumentFieldDef[] = [],
  values: FieldValues = {}
) {
  if (!html.includes('{{')) return html;
  const byKey = new Map(fields.map(field => [field.key, field]));
  return html.replace(FIELD_PLACEHOLDER_PATTERN, (_match, key: string) => {
    const field = byKey.get(key) || {key, label: key, type: 'text' as const};
    return fieldNodeHtml(field, fieldDisplayValue(field as DocumentFieldDef, values[key]));
  });
}

/** Refresh label/type/display of every field node in an HTML string. */
export function syncFieldNodeHtml(html: string, fields: DocumentFieldDef[], values: FieldValues) {
  if (typeof DOMParser === 'undefined' || !html.includes('data-field-key')) return html;
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  const byKey = new Map(fields.map(field => [field.key, field]));
  let changed = false;
  parsed.body.querySelectorAll<HTMLElement>('[data-field-key]').forEach(element => {
    const key = element.getAttribute('data-field-key') || '';
    const field = byKey.get(key);
    if (!field) return;
    const display = fieldDisplayValue(field, values[key]);
    const text = fieldNodeDisplay(field, display);
    if (element.textContent !== text) { element.textContent = text; changed = true; }
    if (element.getAttribute('data-field-label') !== field.label) {
      element.setAttribute('data-field-label', field.label); changed = true;
    }
    if (element.getAttribute('data-field-type') !== field.type) {
      element.setAttribute('data-field-type', field.type); changed = true;
    }
    const className = `emr-field ${isFieldEmpty(field, values[key]) ? 'is-empty' : 'is-filled'}`;
    if (element.getAttribute('class') !== className) { element.setAttribute('class', className); changed = true; }
  });
  return changed ? parsed.body.innerHTML : html;
}

export function fieldKeysInHtml(html: string): string[] {
  const keys: string[] = [];
  const seen = new Set<string>();
  const pattern = /data-field-key="([^"]+)"/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(html))) {
    if (!seen.has(match[1])) { seen.add(match[1]); keys.push(match[1]); }
  }
  return keys;
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    documentField: {
      insertDocumentField: (attributes: DocumentFieldNodeAttributes) => ReturnType;
      updateDocumentFieldAt: (position: number, attributes: Partial<DocumentFieldNodeAttributes>) => ReturnType;
    };
  }
}

export const DocumentFieldNode = TiptapNode.create({
  name: DOCUMENT_FIELD_NODE,
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  draggable: false,

  addAttributes() {
    return {
      fieldKey: {
        default: '',
        parseHTML: element => element.getAttribute('data-field-key') || '',
        renderHTML: attributes => ({'data-field-key': attributes.fieldKey})
      },
      label: {
        default: '',
        parseHTML: element => element.getAttribute('data-field-label') || '',
        renderHTML: attributes => ({'data-field-label': attributes.label})
      },
      fieldType: {
        default: 'text',
        parseHTML: element => element.getAttribute('data-field-type') || 'text',
        renderHTML: attributes => ({'data-field-type': attributes.fieldType})
      },
      display: {
        default: '',
        // Display text is the node's text content in saved HTML.
        parseHTML: element => {
          const text = (element.textContent || '').trim();
          const label = element.getAttribute('data-field-label') || '';
          return text === `[${label}]` ? '' : text;
        },
        renderHTML: () => ({})
      }
    };
  },

  parseHTML() {
    return [{tag: 'span[data-field-key]'}];
  },

  renderHTML({node, HTMLAttributes}) {
    const display = String(node.attrs.display || '');
    const label = String(node.attrs.label || node.attrs.fieldKey || '');
    return [
      'span',
      mergeAttributes(HTMLAttributes, {
        contenteditable: 'false',
        class: `emr-field ${display.trim() ? 'is-filled' : 'is-empty'}`,
        title: label
      }),
      display.trim() ? display : `[${label}]`
    ];
  },

  addCommands() {
    return {
      insertDocumentField: attributes => ({commands}) => commands.insertContent({
        type: DOCUMENT_FIELD_NODE,
        attrs: {...attributes}
      }),
      updateDocumentFieldAt: (position, attributes) => ({state, dispatch}) => {
        const node = state.doc.nodeAt(position);
        if (!node || node.type.name !== DOCUMENT_FIELD_NODE) return false;
        if (dispatch) {
          dispatch(state.tr.setNodeMarkup(position, undefined, {...node.attrs, ...attributes}));
        }
        return true;
      }
    };
  }
});
