'use server';

import { verifyCsrfFromFormData } from '../auth/csrf';
import { getAuthContext } from '../auth/session';
import { closeDispute, reauditDispute } from '../storage/admin-repo';
import { runAuditJob } from './audit-service';

export interface AdminActionState {
  error?: string;
  notice?: string;
  redirectTo?: string;
}

async function requireAdmin(): Promise<{ ok: true; email: string } | { ok: false }> {
  const auth = await getAuthContext();
  if (!auth || auth.user.role !== 'admin') return { ok: false };
  return { ok: true, email: auth.user.email };
}

/* ------------------------------ Contestations ----------------------------- */

export async function closeDisputeAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  if (!(await verifyCsrfFromFormData(formData))) return { error: 'Jeton de sécurité expiré. Rechargez la page.' };
  const admin = await requireAdmin();
  if (!admin.ok) return { error: 'Action réservée à l’administration.' };
  const id = String(formData.get('disputeId') ?? '');
  const action = String(formData.get('action') ?? '');
  const note = String(formData.get('note') ?? '');
  if (action !== 'sans_suite' && action !== 'corrigee') return { error: 'Action inconnue.' };
  const result = await closeDispute({ id, action, note, adminEmail: admin.email });
  if (!result.ok) return { error: result.message ?? 'Action impossible.' };
  return { notice: 'Contestation traitée.', redirectTo: `/admin/contestations/${id}?traite=${action}` };
}

export async function reauditDisputeAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  if (!(await verifyCsrfFromFormData(formData))) return { error: 'Jeton de sécurité expiré. Rechargez la page.' };
  const admin = await requireAdmin();
  if (!admin.ok) return { error: 'Action réservée à l’administration.' };
  const id = String(formData.get('disputeId') ?? '');
  const result = await reauditDispute({ id, adminEmail: admin.email });
  if (!result.ok) return { error: result.message };
  // Nouvel audit (nouvelle version du rapport) lancé en arrière-plan.
  void runAuditJob(result.audit.id, result.site.url).catch((error) => {
    console.error('[clairmark] audit job (contestation) failed', error);
  });
  return { notice: 'Re-audit lancé.', redirectTo: `/admin/contestations/${id}?reaudit=1` };
}
