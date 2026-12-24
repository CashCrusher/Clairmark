'use client';


import { useT } from '@/i18n/client';
import { useActionState, useCallback, useEffect, useRef, useState } from 'react';
import { Button } from './Button';
import { Field } from './Field';
import {
  changePasswordAction,
  deleteAccountAction,
  updateNameAction,
  type AccountFormState,
} from '@/lib/clairmark/server/account-actions';
import { addSiteAction, type SiteFormState } from '@/lib/clairmark/server/site-actions';
import type { AuditProgress, AuditStatus } from '@/lib/clairmark/domain';
import { formatAuditDate } from '@/lib/clairmark/scoring';

/* ------------------------------- Ajout de site ---------------------------- */

export function AddSiteForm({ csrf, quotaReached, maxSites }: { csrf: string; quotaReached: boolean; maxSites: number }) {
  const t = useT();
  const [state, action, pending] = useActionState(addSiteAction, {} as SiteFormState);
  return (
    <form action={action} className="cm-stack" noValidate>
      <input type="hidden" name="csrf" value={csrf} />
      {state.error ? (
        <p className="cm-notice cm-notice--error" role="alert">
          {t(state.error)}
        </p>
      ) : null}
      <Field
        id="add-site-url"
        name="url"
        type="text"
        label={t("Ajouter un site")}
        placeholder="exemple.fr"
        inputMode="url"
        autoComplete="url"
        autoCapitalize="none"
        spellCheck={false}
        hint={
          quotaReached
            ? `Limite de ${maxSites} sites atteinte sur l’offre gratuite. Supprimez un site pour en ajouter un autre.`
            : `Domaine public uniquement (https:// facultatif). L’audit démarre dès l’ajout.`
        }
        disabled={quotaReached || pending}
        required
      />
      <Button type="submit" disabled={quotaReached || pending} data-testid="add-site-submit">
        {pending ? t("Ajout et lancement…") : t("Ajouter et auditer")}
      </Button>
    </form>
  );
}

/* ----------------------------- Relance d'audit ---------------------------- */

const PHASES: { label: string; steps: number[] }[] = [
  { label: 'Lecture', steps: [0, 1, 2] },
  { label: 'Rendu', steps: [3] },
  { label: 'Analyse', steps: [4, 5] },
  { label: 'Rapport', steps: [6] },
];

function phaseFromProgress(progress: AuditProgress | null): { index: number; label: string } {
  const stepIndex = progress?.stepIndex ?? 0;
  const index = Math.max(
    0,
    PHASES.findIndex((phase) => phase.steps.includes(stepIndex)),
  );
  return { index, label: PHASES[index]?.label ?? 'Lecture' };
}

export function RelaunchButton({
  siteId,
  csrf,
  activeAuditId = null,
  size = 'sm',
}: {
  siteId: string;
  csrf: string;
  activeAuditId?: string | null;
  size?: 'sm' | 'md';
}) {
  const t = useT();
  const [auditId, setAuditId] = useState<string | null>(activeAuditId);
  const [running, setRunning] = useState(Boolean(activeAuditId));
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<{ index: number; label: string }>({ index: 0, label: 'Lecture' });
  const busyRef = useRef(false);

  const start = useCallback(async () => {
    // Anti-double-clic : un seul appel à la fois, bouton désactivé pendant l'appel.
    if (busyRef.current || running || starting) return;
    busyRef.current = true;
    setStarting(true);
    setError(null);
    setPhase({ index: 0, label: 'Lecture' });
    try {
      const res = await fetch(`/api/app/sites/${siteId}/audits`, {
        method: 'POST',
        headers: { 'x-csrf-token': csrf },
      });
      const data = (await res.json().catch(() => ({}))) as { auditId?: string; error?: string };
      if (!res.ok || !data.auditId) {
        setError(data.error ? t(data.error) : t("La relance n’a pas pu démarrer."));
        if (res.status === 409) window.location.reload();
        return;
      }
      setAuditId(data.auditId);
      setRunning(true);
    } catch {
      setError(t("Connexion impossible. Réessayez dans un instant."));
    } finally {
      setStarting(false);
      busyRef.current = false;
    }
  }, [csrf, running, siteId, starting, t]);

  useEffect(() => {
    if (!running || !auditId) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let failures = 0;
    const poll = async () => {
      try {
        const res = await fetch(`/api/audit/${auditId}`, { cache: 'no-store' });
        if (cancelled) return;
        if (res.ok) {
          failures = 0;
          const data = (await res.json()) as { status: AuditStatus; progress: AuditProgress | null; errorMessage: string | null };
          setPhase(phaseFromProgress(data.progress));
          if (data.status === 'termine' || data.status === 'erreur') {
            // Rechargement complet de la page pour afficher le résultat persisté
            // (score, plan d’action, historique) sans état client intermédiaire.
            setRunning(false);
            setAuditId(null);
            window.location.reload();
            return;
          }
        } else {
          failures += 1;
        }
      } catch {
        failures += 1;
      }
      if (cancelled) return;
      if (failures >= 8) {
        setError(t("Le suivi a été interrompu. Rechargez la page pour reprendre."));
        setRunning(false);
        return;
      }
      timer = setTimeout(poll, 800);
    };
    void poll();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [auditId, running]);

  return (
    <div className="cm-relaunch">
      <button
        type="button"
        className={`cm-btn cm-btn--${running || starting ? 'secondary' : 'primary'} cm-btn--${size}`}
        onClick={() => void start()}
        disabled={running || starting}
        aria-busy={running || starting}
        data-testid={`relaunch-${siteId}`}
      >
        {running ? `Audit en cours · ${phase.label}` : starting ? t("Lancement…") : t("Relancer l’audit")}
      </button>
      {running ? (
        <ol className="cm-relaunch__phases" aria-label={t("Progression de l’audit")}>
          {PHASES.map((item, index) => (
            <li
              key={item.label}
              className={index < phase.index ? 'is-done' : index === phase.index ? 'is-current' : ''}
              aria-current={index === phase.index ? 'step' : undefined}
            >
              {t(item.label)}
            </li>
          ))}
        </ol>
      ) : null}
      {error ? (
        <p className="cm-small cm-field__error" role="alert" style={{ marginTop: 6 }}>
          {error}
        </p>
      ) : null}
    </div>
  );
}

/* ------------------------- Case du plan d'action --------------------------- */

export function ChecklistToggle({
  auditId,
  criterionId,
  csrf,
  initialDone,
  initialDoneAt,
}: {
  auditId: string;
  criterionId: string;
  csrf: string;
  initialDone: boolean;
  initialDoneAt?: string | null;
}) {
  const t = useT();
  const [done, setDone] = useState(initialDone);
  const [doneAt, setDoneAt] = useState<string | null>(initialDoneAt ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = async (next: boolean) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const previous = done;
    setDone(next);
    try {
      const res = await fetch(`/api/app/audits/${auditId}/checklist`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-csrf-token': csrf },
        body: JSON.stringify({ criterionId, done: next }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setDone(previous);
        setError(data.error ? t(data.error) : t("Enregistrement impossible."));
      } else {
        const data = (await res.json().catch(() => ({}))) as { doneAt?: string };
        // La date du cochage d'origine est conservée si la case était déjà cochée.
        setDoneAt(next ? data.doneAt ?? new Date().toISOString() : null);
        // Prévient le compteur du plan d'action sans recharger la page.
        window.dispatchEvent(new CustomEvent('cm-checklist-change', { detail: { criterionId, done: next } }));
      }
    } catch {
      setDone(previous);
      setError(t("Connexion impossible : l’action n’a pas été enregistrée."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="cm-checktask">
      <label className={`cm-checkline cm-checktask__label${done ? ' is-done' : ''}`}>
        <input
          type="checkbox"
          className="cm-checkbox"
          checked={done}
          disabled={busy}
          onChange={(event) => void toggle(event.target.checked)}
          data-testid={`check-${criterionId}`}
        />
        <span>
          {done ? t("Fait") : t("Marquer comme fait")}
          {done && doneAt ? <span className="cm-small cm-muted"> {t("· fait le")}{' '}{formatAuditDate(doneAt)}</span> : null}
        </span>
      </label>
      {error ? (
        <p className="cm-small cm-field__error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function PlanProgress({ initialDoneIds, total }: { initialDoneIds: string[]; total: number }) {
  const [doneIds, setDoneIds] = useState<Set<string>>(() => new Set(initialDoneIds));

  useEffect(() => {
    const onChange = (event: Event) => {
      const detail = (event as CustomEvent<{ criterionId: string; done: boolean }>).detail;
      if (!detail?.criterionId) return;
      setDoneIds((current) => {
        const next = new Set(current);
        if (detail.done) next.add(detail.criterionId);
        else next.delete(detail.criterionId);
        return next;
      });
    };
    window.addEventListener('cm-checklist-change', onChange);
    return () => window.removeEventListener('cm-checklist-change', onChange);
  }, []);

  const done = doneIds.size;
  return (
    <span className="cm-pill cm-tnum" data-testid="plan-progress" aria-live="polite">
      {done} / {total} fait{done > 1 ? 's' : ''}
    </span>
  );
}

/* --------------------------- Copie message LinkedIn ------------------------ */

export function CopyLinkedInButton({ message }: { message: string }) {
  const t = useT();
  const [copied, setCopied] = useState<'idle' | 'ok' | 'error'>('idle');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied('ok');
    } catch {
      setCopied('error');
    }
    setTimeout(() => setCopied('idle'), 2500);
  };
  return (
    <div className="cm-stack" style={{ gap: 8 }}>
      <button type="button" className="cm-btn cm-btn--secondary cm-btn--sm" onClick={() => void copy()} data-testid="copy-linkedin">
        {copied === 'ok' ? t("Message LinkedIn copié ✓") : copied === 'error' ? t("Copie refusée par le navigateur") : t("Copier un message LinkedIn")}
      </button>
      {copied === 'error' ? <code className="cm-code">{message}</code> : null}
    </div>
  );
}

/* ------------------------------ Copie du badge ---------------------------- */

export function CopyBadgeButton({ code }: { code: string }) {
  const t = useT();
  const [copied, setCopied] = useState<'idle' | 'ok' | 'error'>('idle');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied('ok');
    } catch {
      setCopied('error');
    }
    setTimeout(() => setCopied('idle'), 2500);
  };
  return (
    <div className="cm-stack" style={{ gap: 8 }}>
      <button type="button" className="cm-btn cm-btn--secondary cm-btn--sm" onClick={() => void copy()} data-testid="copy-badge">
        {copied === 'ok' ? t("Badge copié ✓") : copied === 'error' ? t("Copie refusée par le navigateur") : t("Copier le badge")}
      </button>
      {copied === 'error' ? <code className="cm-code">{code}</code> : null}
    </div>
  );
}

/* ------------------------------ Copie d'un code ---------------------------- */

export function CopyCodeButton({ code }: { code: string }) {
  const t = useT();
  const [copied, setCopied] = useState<'idle' | 'ok' | 'error'>('idle');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied('ok');
    } catch {
      setCopied('error');
    }
    setTimeout(() => setCopied('idle'), 2500);
  };
  return (
    <div className="cm-stack" style={{ gap: 8 }}>
      <button type="button" className="cm-btn cm-btn--secondary cm-btn--sm" onClick={() => void copy()} data-testid="copy-widget">
        {copied === 'ok' ? t('Code copié ✓') : copied === 'error' ? t('Copie refusée par le navigateur') : t('Copier le code')}
      </button>
      {copied === 'error' ? <code className="cm-code">{code}</code> : null}
    </div>
  );
}

/* ------------------------------ Formulaires compte ------------------------- */

const accountInitial: AccountFormState = {};

function AccountNotice({ state }: { state: AccountFormState }) {
  const t = useT();
  if (state.error) {
    return (
      <p className="cm-notice cm-notice--error" role="alert">
        {t(state.error)}
      </p>
    );
  }
  if (state.notice) {
    return (
      <p className="cm-notice cm-notice--success" role="status">
        {t(state.notice)}
      </p>
    );
  }
  return null;
}

export function UpdateNameForm({ csrf, name }: { csrf: string; name: string }) {
  const t = useT();
  const [state, action, pending] = useActionState(updateNameAction, accountInitial);
  return (
    <form action={action} className="cm-stack" style={{ gap: 12 }} noValidate>
      <input type="hidden" name="csrf" value={csrf} />
      <AccountNotice state={state} />
      <Field id="account-name" name="name" type="text" label="Nom" defaultValue={name} autoComplete="name" required />
      <div>
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? t("Enregistrement…") : t("Enregistrer le nom")}
        </Button>
      </div>
    </form>
  );
}

export function ChangePasswordForm({ csrf }: { csrf: string }) {
  const t = useT();
  const [state, action, pending] = useActionState(changePasswordAction, accountInitial);
  return (
    <form action={action} className="cm-stack" style={{ gap: 12 }} noValidate>
      <input type="hidden" name="csrf" value={csrf} />
      <AccountNotice state={state} />
      <Field id="account-current" name="current" type="password" label={t("Mot de passe actuel")} autoComplete="current-password" required />
      <Field
        id="account-password"
        name="password"
        type="password"
        label={t("Nouveau mot de passe")}
        hint={t("8 caractères minimum.")}
        autoComplete="new-password"
        required
        minLength={8}
      />
      <Field id="account-confirm" name="confirm" type="password" label={t("Confirmer le nouveau mot de passe")} autoComplete="new-password" required />
      <div>
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? t("Mise à jour…") : t("Changer le mot de passe")}
        </Button>
      </div>
    </form>
  );
}

export function DeleteAccountForm({ csrf, email }: { csrf: string; email: string }) {
  const t = useT();
  const [state, action, pending] = useActionState(deleteAccountAction, accountInitial);
  return (
    <form action={action} className="cm-stack" style={{ gap: 12 }} noValidate>
      <input type="hidden" name="csrf" value={csrf} />
      <AccountNotice state={state} />
      <Field
        id="delete-confirm"
        name="confirm"
        type="text"
        label={t("Saisissez SUPPRIMER pour confirmer")}
        autoComplete="off"
        placeholder="SUPPRIMER"
        required
      />
      <Field
        id="delete-password"
        name="password"
        type="password"
        label={t("Votre mot de passe")}
        hint={`Confirme la suppression définitive du compte ${email} et de toutes ses données.`}
        autoComplete="current-password"
        required
      />
      <div>
        <Button type="submit" variant="secondary" size="sm" disabled={pending} data-testid="delete-account-submit">
          {pending ? t("Suppression…") : t("Supprimer définitivement mon compte")}
        </Button>
      </div>
    </form>
  );
}
