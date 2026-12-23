'use server';

import { redirect } from 'next/navigation';
import { verifyCsrfFromFormData } from '../auth/csrf';
import { getAuthContext } from '../auth/session';
import { addSiteForOrg, startSiteAudit } from '../storage/account-repo';
import { scheduleAuditJob } from './audit-service';

export interface SiteFormState {
  error?: string;
}

export async function addSiteAction(_prev: SiteFormState, formData: FormData): Promise<SiteFormState> {
  if (!(await verifyCsrfFromFormData(formData))) return { error: 'Session de formulaire expirée. Rechargez la page.' };
  const auth = await getAuthContext();
  if (!auth) return { error: 'Vous devez être connecté.' };
  const rawUrl = String(formData.get('url') ?? '');
  const added = await addSiteForOrg({ orgId: auth.organization.id, rawUrl });
  if (!added.ok) return { error: added.message };

  const started = await startSiteAudit({ orgId: auth.organization.id, siteId: added.site.id });
  if (started.ok) {
    // En local : arrière-plan. Sur Vercel : attend la fin dans la requête (maxDuration 300 s).
    await scheduleAuditJob(started.audit.id, added.site.url);
  }
  redirect(`/app/sites/${added.site.id}`);
}
