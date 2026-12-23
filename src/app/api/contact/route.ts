import { NextResponse } from 'next/server';
import { CONTACT_SUBJECT_IDS } from '@/lib/clairmark/contact';
import { clientIpFromHeaders } from '@/lib/clairmark/server/audit-service';
import { createContactRequest, hashIp } from '@/lib/clairmark/storage/repo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function clean(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\r\n/g, '\n').trim().slice(0, max + 1);
}

/** Enregistre une demande de contact. Aucun e-mail n'est envoyé (pas de fournisseur configuré). */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Requête invalide.' }, { status: 400 });
  }
  const data = (body ?? {}) as Record<string, unknown>;
  const name = clean(data.name, 100);
  const email = clean(data.email, 200).toLowerCase();
  const subject = clean(data.subject, 40);
  const message = clean(data.message, 4000);
  const site = clean(data.site, 200);
  const honeypot = typeof data.website === 'string' ? data.website.trim() : '';

  // Piège à robots : on répond comme si tout allait bien, sans rien enregistrer.
  if (honeypot) {
    return NextResponse.json({ ok: true, reference: 'dem_recue', honeypot: true }, { status: 200 });
  }

  const errors: Record<string, string> = {};
  if (name.length < 2) errors.name = 'Indiquez votre nom (2 caractères minimum).';
  if (!EMAIL_RE.test(email) || email.length > 190) errors.email = 'Indiquez une adresse e-mail valide, par exemple prenom@exemple.fr.';
  if (!CONTACT_SUBJECT_IDS.includes(subject)) errors.subject = 'Choisissez un sujet dans la liste.';
  if (message.length < 20) errors.message = 'Décrivez votre demande en quelques phrases (20 caractères minimum).';
  if (message.length > 4000) errors.message = 'Le message dépasse 4 000 caractères. Résumez-le ou envoyez-le en deux fois.';
  if (site.length > 200) errors.site = 'L’adresse du site est trop longue.';
  if (Object.keys(errors).length > 0) {
    return NextResponse.json({ error: 'Certains champs sont à corriger.', fields: errors }, { status: 400 });
  }

  try {
    const ipHash = hashIp(clientIpFromHeaders(request.headers));
    const result = await createContactRequest({ name, email, subject, message, site: site || null, ipHash });
    if (!result.ok) {
      return NextResponse.json({ error: result.message }, { status: 429 });
    }
    return NextResponse.json({ ok: true, reference: result.request.id }, { status: 201 });
  } catch (error) {
    console.error('[clairmark] POST /api/contact', error);
    return NextResponse.json(
      { error: 'La demande n’a pas pu être enregistrée. Réessayez dans un instant ; rien n’a été envoyé.' },
      { status: 500 },
    );
  }
}
