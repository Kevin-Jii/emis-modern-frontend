import type {ConsentSignature} from '../../api/clinical-api';
import {shanghaiLocalDateTime} from '../../business-date';

export type ConsentSignDraft = {
  customerId?: number;
  treatmentRecordId?: number;
  signerName: string;
  signerRole: string;
};

export function consentSignedAt(value: unknown) {
  const consent = value as Partial<ConsentSignature>;
  return shanghaiLocalDateTime(consent.signedAt || consent.evidence?.signedAt) || '未记录';
}

export function consentDigest(value: unknown) {
  const consent = value as Partial<ConsentSignature>;
  return consent.signatureDigest || consent.evidence?.signatureDigest || '';
}

export function shortHash(value?: string) {
  return value ? `${value.slice(0, 12)}…${value.slice(-8)}` : '未记录';
}
