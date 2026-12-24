'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { verifyCsrfFromFormData } from '../auth/csrf';
import { getAuthContext } from '../auth/session';
import { addSiteForOrg, startSiteAudit, renewWidgetKey, updateWidgetConfigForSite } from '../storage/account-repo';
import { scheduleAuditJob } from './audit-service';

export interface SiteFormState {
  error?: string;
}

export async function renewWidgetKeyAction(formData: FormData): Promise<void> {
  if (!(await verifyCsrfFromFormData(formData))) return;
  const auth = await getAuthContext();
  if (!auth) return;
  const siteId = String(formData.get('siteId') ?? '');
  if (!siteId) return;
  await renewWidgetKey(auth.organization.id, siteId);
  revalidatePath(`/app/sites/${siteId}`);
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

export async function updateWidgetConfigAction(formData: FormData): Promise<void> {
  if (!(await verifyCsrfFromFormData(formData))) return;
  const auth = await getAuthContext();
  if (!auth) return;
  const siteId = String(formData.get('siteId') ?? '');
  if (!siteId) return;
  const transparentRaw = String(formData.get('transparent') ?? '0');
  const config = {
    theme: String(formData.get('theme') ?? 'auto') as 'auto' | 'light' | 'dark',
    format: String(formData.get('format') ?? 'compact') as 'compact' | 'full',
    style: String(formData.get('style') ?? 'rounded') as 'rounded' | 'sharp' | 'pill',
    color: String(formData.get('color') ?? '#0E8C87'),
    background: String(formData.get('background') ?? formData.get('bg') ?? 'transparent'),
    transparent: transparentRaw === '1' || transparentRaw === 'true' || transparentRaw === 'on',
  };
  await updateWidgetConfigForSite(auth.organization.id, siteId, config);
  revalidatePath(`/app/sites/${siteId}`);
}

// Alias pour compatibilité.
export const saveWidgetConfigAction = updateWidgetConfigAction;
export const updateSiteWidgetConfigAction = updateWidgetConfigAction;
