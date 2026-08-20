import {
  normalizeFormDefinition,
  type DynamicFormDefinition,
  type DynamicFormVersion
} from '@emis/dynamic-form-vue';

export type PublishedConsentForm = {
  definition: DynamicFormDefinition;
  publishedVersion: DynamicFormVersion;
};

export function resolvePublishedConsentForms(
  forms: readonly DynamicFormDefinition[]
): PublishedConsentForm[] {
  const published: PublishedConsentForm[] = [];
  for (const form of forms) {
    const versionNumber = Number(form.publishedVersion);
    if (form.status === 'archived' || !Number.isInteger(versionNumber) || versionNumber <= 0) continue;
    const version = form.versions.find(item => item.version === versionNumber);
    if (!version) continue;
    published.push({
      definition: normalizeFormDefinition({
        ...form,
        status: 'published',
        publishedVersion: version.version,
        fields: version.fields,
        settings: version.settings,
        versions: [version]
      }),
      publishedVersion: version
    });
  }
  return published.sort((left, right) => left.definition.name.localeCompare(right.definition.name, 'zh-CN'));
}

export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortJsonValue(value));
}

function sortJsonValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortJsonValue);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, item]) => [key, sortJsonValue(item)])
  );
}
