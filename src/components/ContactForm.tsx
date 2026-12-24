'use client';


import { useT } from '@/i18n/client';
import { useState } from 'react';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { Button } from '@/components/Button';
import { FieldShell } from '@/components/Field';
import { CONTACT_SUBJECTS } from '@/lib/clairmark/contact';

interface ContactFormProps {
  defaultSubject?: string;
  defaultSite?: string;
}

type Status = 'idle' | 'submitting' | 'success' | 'error';

export function ContactForm({ defaultSubject = 'question-generale', defaultSite = '' }: ContactFormProps) {
  const t = useT();
  const [status, setStatus] = useState<Status>('idle');
  const [reference, setReference] = useState('');
  const [globalError, setGlobalError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const initialSubject = CONTACT_SUBJECTS.some((s) => s.id === defaultSubject) ? defaultSubject : 'question-generale';

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === 'submitting') return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      name: String(data.get('name') ?? ''),
      email: String(data.get('email') ?? ''),
      subject: String(data.get('subject') ?? ''),
      site: String(data.get('site') ?? ''),
      message: String(data.get('message') ?? ''),
      website: String(data.get('website') ?? ''),
      consent: String(data.get('consent') ?? ''),
    };
    if (!payload.consent) {
      setFieldErrors({ consent: t("Cochez la case pour confirmer que nous pouvons traiter votre demande.") });
      setGlobalError('');
      setStatus('error');
      return;
    }
    setStatus('submitting');
    setGlobalError('');
    setFieldErrors({});
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        reference?: string;
        error?: string;
        fields?: Record<string, string>;
      };
      if (response.ok && json.ok) {
        setReference(json.reference ?? '');
        setStatus('success');
        form.reset();
        return;
      }
      setFieldErrors(json.fields ?? {});
      setGlobalError(json.error ? t(json.error) : t("La demande n’a pas pu être enregistrée. Réessayez dans un instant."));
      setStatus('error');
    } catch {
      setGlobalError(t("Impossible de joindre le serveur. Vérifiez votre connexion et réessayez : rien n’a été enregistré."));
      setStatus('error');
    }
  }

  if (status === 'success') {
    return (
      <div className="cm-notice cm-notice--success cm-stack" role="status" style={{ gap: 8 }}>
        <strong>{t("Demande enregistrée.")}</strong>
        <p>
          {t("Référence :")}{' '}<code>{reference}</code>{t(". Votre message est bien stocké côté Clairmark avec l’adresse e-mail indiquée pour la réponse. Aucun e-mail de confirmation n’est envoyé pour l’instant : Paul Dumas lit la demande directement et répond en général sous deux jours ouvrés.")}{' '}</p>
        <p className="cm-small">
          {t("Besoin d’écrire à nouveau ?")}{' '}
          <button type="button" className="cm-link-btn" onClick={() => setStatus('idle')}>
            {t("Envoyer une autre demande")}{' '}</button>
        </p>
      </div>
    );
  }

  const busy = status === 'submitting';

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="cm-stack"
      style={{ gap: 16 }}
      aria-describedby={globalError ? 'contact-error' : undefined}
    >
      {globalError ? (
        <div id="contact-error" className="cm-notice cm-notice--error" role="alert">
          <strong>{t("Demande non enregistrée.")}</strong> {globalError}
        </div>
      ) : null}

      <div className="cm-grid cm-grid--2" style={{ gap: 16 }}>
        <FieldShell id="contact-name" label={t("Votre nom")} required error={fieldErrors.name ?? null}>
          <input
            id="contact-name"
            name="name"
            type="text"
            autoComplete="name"
            required
            maxLength={100}
            className="cm-input"
            placeholder={t("Camille Martin")}
            aria-invalid={fieldErrors.name ? true : undefined}
            aria-describedby={fieldErrors.name ? 'contact-name-error' : undefined}
          />
        </FieldShell>
        <FieldShell
          id="contact-email"
          label={t("Votre e-mail")}
          required
          error={fieldErrors.email ?? null}
          hint={t("Sert uniquement à vous répondre.")}
        >
          <input
            id="contact-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={190}
            className="cm-input"
            placeholder="camille@exemple.fr"
            aria-invalid={fieldErrors.email ? true : undefined}
            aria-describedby={fieldErrors.email ? 'contact-email-error' : 'contact-email-hint'}
          />
        </FieldShell>
      </div>

      <div className="cm-grid cm-grid--2" style={{ gap: 16 }}>
        <FieldShell id="contact-subject" label="Sujet" required error={fieldErrors.subject ?? null}>
          <select
            id="contact-subject"
            name="subject"
            defaultValue={initialSubject}
            className="cm-input"
            required
            aria-invalid={fieldErrors.subject ? true : undefined}
            aria-describedby={fieldErrors.subject ? 'contact-subject-error' : undefined}
          >
            {CONTACT_SUBJECTS.map((s) => (
              <option key={s.id} value={s.id}>
                {t(s.label)}
              </option>
            ))}
          </select>
        </FieldShell>
        <FieldShell id="contact-site" label={t("Site concerné")} hint={t("Facultatif. Ex. : monsite.fr")} error={fieldErrors.site ?? null}>
          <input
            id="contact-site"
            name="site"
            type="text"
            inputMode="url"
            maxLength={200}
            defaultValue={defaultSite}
            className="cm-input"
            placeholder="monsite.fr"
            aria-describedby={fieldErrors.site ? 'contact-site-error' : 'contact-site-hint'}
          />
        </FieldShell>
      </div>

      <FieldShell
        id="contact-message"
        label={t("Votre message")}
        required
        error={fieldErrors.message ?? null}
        hint={t("20 caractères minimum, 4 000 maximum.")}
      >
        <textarea
          id="contact-message"
          name="message"
          required
          rows={7}
          maxLength={4000}
          className="cm-input"
          placeholder={t("Décrivez votre question ou votre demande.")}
          aria-invalid={fieldErrors.message ? true : undefined}
          aria-describedby={fieldErrors.message ? 'contact-message-error' : 'contact-message-hint'}
        />
      </FieldShell>

      {/* Piège à robots, invisible pour les personnes. */}
      <div aria-hidden="true" style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, overflow: 'hidden' }}>
        <label htmlFor="contact-website">{t("Ne pas remplir ce champ")}</label>
        <input id="contact-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="cm-field">
        <label className="cm-checkline" htmlFor="contact-consent">
          <input id="contact-consent" name="consent" type="checkbox" required value="oui" className="cm-checkbox" />
          <span>
            {t("J’accepte que mon nom, mon e-mail et mon message soient enregistrés pour traiter ma demande. Voir la")}{' '}
            <Link href="/legal/confidentialite">{t("politique de confidentialité")}</Link>.
          </span>
        </label>
        {fieldErrors.consent ? (
          <p id="contact-consent-error" className="cm-field__error" role="alert">
            <span aria-hidden="true">!</span>
            <span>{fieldErrors.consent}</span>
          </p>
        ) : null}
      </div>

      <div className="cm-row">
        <Button type="submit" disabled={busy}>
          {busy ? t("Enregistrement…") : t("Envoyer la demande")}
        </Button>
        <span className="cm-small cm-muted">{t("Champs obligatoires : nom, e-mail, sujet, message.")}</span>
      </div>
    </form>
  );
}
