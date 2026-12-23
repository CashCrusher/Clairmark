'use client';

import { useActionState, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { AuditProgress, AuditStatus } from '@/lib/clairmark/domain';
import { closeDisputeAction, reauditDisputeAction, type AdminActionState } from '@/lib/clairmark/server/admin-actions';

const initialState: AdminActionState = {};

/** Navigation complète vers une URL admin ; force le rechargement même si l'URL est déjà la même (hash compris). */
function hardNavigate(url: string) {
  const current = window.location.pathname + window.location.search + window.location.hash;
  if (current === url) window.location.reload();
  else window.location.assign(url);
}

function StateNotice({ state }: { state: AdminActionState }) {
  if (state.error) {
    return (
      <p className="cm-notice cm-notice--error" role="alert">
        {state.error}
      </p>
    );
  }
  if (state.notice) {
    return (
      <p className="cm-notice cm-notice--success" role="status">
        {state.notice}
      </p>
    );
  }
  return null;
}

/** Bouton de relance admin : un seul appel à la fois, suivi réel puis rechargement. */
export function AdminRelaunchButton({ auditId, csrf, active = false }: { auditId: string; csrf: string; active?: boolean }) {
  const router = useRouter();
  const [running, setRunning] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [followId, setFollowId] = useState<string | null>(null);
  const [phase, setPhase] = useState('Lecture');
  const busyRef = useRef(false);

  const start = useCallback(async () => {
    if (busyRef.current || running || starting) return;
    busyRef.current = true;
    setStarting(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/audits/${auditId}/relaunch`, {
        method: 'POST',
        headers: { 'x-csrf-token': csrf },
      });
      const data = (await res.json().catch(() => ({}))) as { auditId?: string; error?: string };
      if (!res.ok || !data.auditId) {
        setError(data.error ?? 'La relance n’a pas pu démarrer.');
        return;
      }
      setFollowId(data.auditId);
      setRunning(true);
      setPhase('Lecture');
    } catch {
      setError('Connexion impossible.');
    } finally {
      setStarting(false);
      busyRef.current = false;
    }
  }, [auditId, csrf, running, starting]);

  useEffect(() => {
    if (!running || !followId) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const labels: Record<string, string> = {
      validation: 'Lecture',
      robots: 'Lecture',
      accueil: 'Lecture',
      pages: 'Rendu',
      liens: 'Analyse',
      analyse: 'Analyse',
      score: 'Rapport',
    };
    const poll = async () => {
      try {
        const res = await fetch(`/api/audit/${followId}`, { cache: 'no-store' });
        if (cancelled) return;
        if (res.ok) {
          const data = (await res.json()) as { status: AuditStatus; progress: AuditProgress | null };
          if (data.progress) setPhase(labels[data.progress.step] ?? 'Lecture');
          if (data.status === 'termine' || data.status === 'erreur') {
            setRunning(false);
            router.refresh();
            window.location.reload();
            return;
          }
        }
      } catch {
        /* nouvel essai */
      }
      if (!cancelled) timer = setTimeout(poll, 800);
    };
    void poll();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [followId, running, router]);

  return (
    <div className="cm-relaunch">
      <button
        type="button"
        className="cm-btn cm-btn--secondary cm-btn--sm"
        onClick={() => void start()}
        disabled={running || starting || active}
        data-testid={`admin-relaunch-${auditId}`}
        title={active ? 'Un audit est déjà en cours pour ce site' : undefined}
      >
        {running ? `Audit en cours · ${phase}` : starting ? 'Lancement…' : active ? 'Audit en cours' : 'Relancer'}
      </button>
      {error ? (
        <p className="cm-small cm-field__error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function DeleteAuditForm({ auditId, csrf, domain }: { auditId: string; csrf: string; domain: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const remove = async () => {
    if (pending) return;
    if (!window.confirm(`Supprimer définitivement l’audit de ${domain} (score, constats, preuves, rapport, badge) ?`)) return;
    setPending(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/audits/${auditId}`, {
        method: 'DELETE',
        headers: { 'x-csrf-token': csrf },
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? 'Suppression impossible.');
        setPending(false);
        return;
      }
      hardNavigate('/admin/audits?supprime=1');
    } catch {
      setError('Connexion impossible.');
      setPending(false);
    }
  };
  return (
    <span style={{ display: 'inline-flex', flexDirection: 'column', gap: 4 }}>
      <button
        type="button"
        className="cm-btn cm-btn--ghost cm-btn--sm"
        onClick={() => void remove()}
        disabled={pending}
        data-testid={`admin-delete-${auditId}`}
      >
        {pending ? 'Suppression…' : 'Supprimer'}
      </button>
      {error ? (
        <span className="cm-small cm-field__error" role="alert">
          {error}
        </span>
      ) : null}
    </span>
  );
}

/** Bouton de changement de statut d'une demande de contact (lue / traitée / rouverte). */
export function ContactStatusButton({
  id,
  csrf,
  status,
  label,
  variant = 'secondary',
}: {
  id: string;
  csrf: string;
  status: 'nouvelle' | 'lue' | 'traitee';
  label: string;
  variant?: 'secondary' | 'primary' | 'ghost';
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const update = async () => {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/demandes/${id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', 'x-csrf-token': csrf },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? 'Mise à jour impossible.');
        setPending(false);
        return;
      }
      hardNavigate(`/admin/demandes?maj=1#${id}`);
    } catch {
      setError('Connexion impossible.');
      setPending(false);
    }
  };
  return (
    <span style={{ display: 'inline-flex', flexDirection: 'column', gap: 4 }}>
      <button
        type="button"
        className={`cm-btn cm-btn--${variant} cm-btn--sm`}
        onClick={() => void update()}
        disabled={pending}
        data-testid={`demande-${status}-${id}`}
      >
        {pending ? 'Enregistrement…' : label}
      </button>
      {error ? (
        <span className="cm-small cm-field__error" role="alert">
          {error}
        </span>
      ) : null}
    </span>
  );
}

/** Actions sur une contestation : classer sans suite (motif), marquer corrigé, re-auditer le site. */
export function DisputeActions({ disputeId, csrf, closed }: { disputeId: string; csrf: string; closed: boolean }) {
  const [closeState, closeAction, closePending] = useActionState(closeDisputeAction, initialState);
  const [reauditState, reauditAction, reauditPending] = useActionState(reauditDisputeAction, initialState);
  const redirectTo = closeState.redirectTo ?? reauditState.redirectTo ?? null;
  useEffect(() => {
    if (!redirectTo) return;
    // Navigation complète : la page recharge l'état réel du serveur (journal, statut, bandeau).
    hardNavigate(redirectTo);
  }, [redirectTo]);

  if (closed) {
    return <p className="cm-small cm-muted">Cette contestation est clôturée : aucune action supplémentaire n’est possible.</p>;
  }

  return (
    <div className="cm-stack" style={{ gap: 16 }}>
      <StateNotice state={closeState} />
      <StateNotice state={reauditState} />
      <div className="cm-grid cm-grid--2" style={{ alignItems: 'start' }}>
        <form action={closeAction} className="cm-panel cm-stack" style={{ gap: 10 }} noValidate>
          <input type="hidden" name="csrf" value={csrf} />
          <input type="hidden" name="disputeId" value={disputeId} />
          <input type="hidden" name="action" value="sans_suite" />
          <h3 className="cm-h3">Classer sans suite</h3>
          <p className="cm-small cm-muted">Le constat contesté reste publié. Un motif est obligatoire et journalisé.</p>
          <label className="cm-field__label" htmlFor="dispute-note-sans-suite">
            Motif
          </label>
          <textarea
            id="dispute-note-sans-suite"
            name="note"
            className="cm-input"
            rows={3}
            minLength={5}
            required
            placeholder="Pourquoi la contestation n’est pas fondée."
          />
          <div>
            <button type="submit" className="cm-btn cm-btn--secondary cm-btn--sm" disabled={closePending} data-testid="dispute-sans-suite">
              {closePending ? 'Enregistrement…' : 'Classer sans suite'}
            </button>
          </div>
        </form>

        <form action={closeAction} className="cm-panel cm-stack" style={{ gap: 10 }} noValidate>
          <input type="hidden" name="csrf" value={csrf} />
          <input type="hidden" name="disputeId" value={disputeId} />
          <input type="hidden" name="action" value="corrigee" />
          <h3 className="cm-h3">Marquer comme corrigé</h3>
          <p className="cm-small cm-muted">
            La contestation est close et le bandeau disparaît du rapport public. Le rapport publié garde ses constats.
          </p>
          <label className="cm-field__label" htmlFor="dispute-note-corrigee">
            Note interne (facultative)
          </label>
          <textarea id="dispute-note-corrigee" name="note" className="cm-input" rows={3} placeholder="Ce qui a été corrigé ou vérifié." />
          <div>
            <button type="submit" className="cm-btn cm-btn--primary cm-btn--sm" disabled={closePending} data-testid="dispute-corrigee">
              {closePending ? 'Enregistrement…' : 'Marquer comme corrigé'}
            </button>
          </div>
        </form>
      </div>

      <form action={reauditAction} className="cm-panel cm-stack" style={{ gap: 10 }} noValidate>
        <input type="hidden" name="csrf" value={csrf} />
        <input type="hidden" name="disputeId" value={disputeId} />
        <h3 className="cm-h3">Re-auditer le site</h3>
        <p className="cm-small cm-muted">
          Crée un nouvel audit (nouvelle version du rapport public) sans modifier le rapport contesté. La contestation passe
          « en cours d’examen » et le bandeau reste affiché sur l’ancien rapport jusqu’à sa clôture.
        </p>
        <div>
          <button type="submit" className="cm-btn cm-btn--secondary cm-btn--sm" disabled={reauditPending} data-testid="dispute-reaudit">
            {reauditPending ? 'Lancement…' : 'Re-auditer le site'}
          </button>
        </div>
      </form>
    </div>
  );
}
