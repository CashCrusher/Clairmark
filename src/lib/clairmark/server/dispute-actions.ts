'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { verifyCsrfFromFormData } from '../auth/csrf';
import { checkMemoryRateLimit } from '../auth/rate-limit';
import { isValidEmail, normalizeEmail } from '../auth/tokens';
import { ALL_CRITERIA_BY_ID as CRITERIA_BY_ID } from '../grid-registry';
import { createDispute } from '../storage/admin-repo';
import { findReportBySlug } from '../storage/repo';
import { clientIpFromHeaders } from './audit-service';

export interface DisputeFormState {
  error?: string;
}

const DISPUTE_RATE = { max: 6, windowMs: 60 * 60_000 };

/** Enregistre une contestation depuis un rapport public (CSRF + limite de débit en mémoire). */
export async function createDisputeAction(_prev: DisputeFormState, formData: FormData): Promise<DisputeFormState> {
  if (!(await verifyCsrfFromFormData(formData))) {
    return { error: 'Session de formulaire expirée. Rechargez la page et réessayez.' };
  }
  const ip = clientIpFromHeaders(await headers());
  const limit = checkMemoryRateLimit('dispute:ip', ip, DISPUTE_RATE);
  if (!limit.allowed) {
    return { error: `Trop de contestations envoyées. Réessayez dans ${Math.ceil(limit.retryAfterSeconds / 60)} min.` };
  }

  const reportId = String(formData.get('reportId') ?? '').trim();
  const criterionId = String(formData.get('criterionId') ?? '').trim();
  const message = String(formData.get('message') ?? '').trim();
  const email = normalizeEmail(String(formData.get('email') ?? ''));
  const proofUrlRaw = String(formData.get('proofUrl') ?? '').trim();

  if (!reportId) return { error: 'Rapport introuvable.' };
  const report = await findReportBySlug(reportId);
  const auditId = report?.auditId ?? reportId;
  if (!CRITERIA_BY_ID.has(criterionId)) return { error: 'Choisissez le constat concerné dans la liste.' };
  if (message.length < 20) return { error: 'Expliquez en quelques phrases pourquoi ce constat est faux (20 caractères minimum).' };
  if (message.length > 3000) return { error: 'L’explication dépasse 3 000 caractères. Résumez-la.' };
  if (!isValidEmail(email)) return { error: 'Indiquez une adresse e-mail valide pour vous répondre.' };
  let proofUrl: string | null = null;
  if (proofUrlRaw) {
    try {
      const parsed = new URL(proofUrlRaw);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error('schéma');
      proofUrl = parsed.toString();
    } catch {
      return { error: 'L’URL de la preuve doit être une adresse http ou https valide.' };
    }
  }

  const created = await createDispute({ auditId, criterionId, message, email, proofUrl });
  if (!created.ok) return { error: created.message };
  redirect(`/rapport/${reportId}?contestation=envoyee`);
}
