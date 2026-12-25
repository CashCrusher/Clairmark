'use client';


import { useT } from '@/i18n/client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { AuditProgress, AuditStatus } from '@/lib/clairmark/domain';
import { AUDIT_STEPS } from '@/lib/clairmark/steps';
import { track } from '@/lib/clairmark/track';
import { Button } from './Button';
import { Field } from './Field';

interface AuditLauncherProps {
  /** URL pré-remplie (depuis l'accueil) : l'analyse démarre automatiquement. */
  initialUrl?: string;
  /** Reprend le suivi d'un audit déjà lancé (page /audit/[id] en cours). */
  resumeAuditId?: string;
}

interface AuditStateResponse {
  id: string;
  status: AuditStatus;
  progress: AuditProgress | null;
  score: number | null;
  errorMessage: string | null;
}

const INITIAL_PROGRESS: AuditProgress = {
  step: 'validation',
  stepIndex: 0,
  stepCount: AUDIT_STEPS.length,
  detail: 'Préparation de l’analyse',
};

export function AuditLauncher({ initialUrl = '', resumeAuditId }: AuditLauncherProps) {
  const t = useT();
  const router = useRouter();
  const [url, setUrl] = useState(initialUrl);
  const [phase, setPhase] = useState<'idle' | 'starting' | 'running'>(resumeAuditId ? 'running' : 'idle');
  const [auditId, setAuditId] = useState<string | null>(resumeAuditId ?? null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<AuditProgress>(INITIAL_PROGRESS);
  const autoStarted = useRef(false);
  const busy = phase !== 'idle';

  const start = useCallback(
    async (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed) {
        setError(t("Saisissez l’adresse de votre site, par exemple exemple.fr."));
        return;
      }
      setError(null);
      setPhase('starting');
      setProgress(INITIAL_PROGRESS);
      try {
        const res = await fetch('/api/audit', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ url: trimmed }),
        });
        const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
        if (!res.ok || !data.id) {
          setError(data.error ?? t("L’analyse n’a pas pu démarrer. Réessayez dans un instant."));
          setPhase('idle');
          return;
        }
        setAuditId(data.id);
        track('audit_lance', { emplacement: 'audit' });
        setProgress({ step: 'validation', stepIndex: 0, stepCount: AUDIT_STEPS.length, detail: t("Audit en file d’attente") });
        setPhase('running');
      } catch {
        setError(t("Connexion impossible. Vérifiez votre réseau puis réessayez."));
        setPhase('idle');
      }
    },
    [t],
  );

  // Démarrage automatique quand l'URL arrive depuis la page d'accueil.
  useEffect(() => {
    if (initialUrl && !resumeAuditId && !autoStarted.current) {
      autoStarted.current = true;
      void start(initialUrl);
    }
  }, [initialUrl, resumeAuditId, start]);

  // Suivi de la progression par polling tant que l'audit tourne.
  useEffect(() => {
    if (phase !== 'running' || !auditId) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let failures = 0;

    const poll = async () => {
      try {
        const res = await fetch(`/api/audit/${auditId}`, { cache: 'no-store' });
        if (cancelled) return;
        if (res.status === 404) {
          setError(t("Cet audit est introuvable. Relancez une analyse."));
          setPhase('idle');
          setAuditId(null);
          return;
        }
        if (res.ok) {
          failures = 0;
          const data = (await res.json()) as AuditStateResponse;
          if (data.progress) setProgress(data.progress);
          if (data.status === 'termine' || data.status === 'erreur') {
            track('audit_termine', { statut: data.status === 'termine' ? 'termine' : 'erreur' });
            router.push(`/audit/${auditId}`);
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
        setError(t("Le suivi de l’analyse a été interrompu. Rechargez la page pour reprendre."));
        setPhase('idle');
        return;
      }
      timer = setTimeout(poll, 700);
    };

    void poll();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [phase, auditId, router, t]);

  if (busy) {
    const stepIndex = phase === 'starting' ? 0 : progress.stepIndex;
    const value = phase === 'starting' ? 0.04 : Math.min(1, (stepIndex + 1) / AUDIT_STEPS.length);
    const pct = Math.round(value * 100);
    const currentLabel = AUDIT_STEPS[stepIndex]?.label ?? t("Analyse en cours");
    return (
      <section className="cm-wait" aria-live="polite" aria-busy="true">
        <div className="cm-wait__live">
          <span className="cm-eyebrow">{t("Analyse en cours")}</span>
          <h2 className="cm-wait__title">{t("Nous lisons votre site, sans rien y modifier.")}</h2>
          <p className="cm-wait__detail">
            {t("Étape en cours :")}{' '}<strong>{t(currentLabel)}</strong>. {progress.detail ? `${t(progress.detail)}. ` : ''}
            {t("Chaque étape s’affiche dès qu’elle commence : la progression suit l’état réel de l’audit, sans durée inventée. Votre audit continue même si vous fermez cette page.")}
          </p>
          <div>
            <div className="cm-wait__pct">
              <span>{t(currentLabel)}</span>
              <span className="cm-tnum">{pct} %</span>
            </div>
            <div
              className="cm-wait__progress"
              role="progressbar"
              aria-label={currentLabel}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pct}
              aria-valuetext={`${pct} %`}
              style={{ marginTop: 8 }}
            >
              <span style={{ width: `${pct}%` }} />
            </div>
          </div>
          <noscript>
            <p className="cm-wait__detail">{t("L’analyse nécessite JavaScript. Activez-le puis rechargez cette page.")}</p>
          </noscript>
        </div>
        <ol className="cm-waitsteps" aria-label={t("Étapes de l’analyse")}>
          {AUDIT_STEPS.map((step, index) => {
            const state =
              phase === 'starting' ? (index === 0 ? 'current' : 'todo') : index < stepIndex ? 'done' : index === stepIndex ? 'current' : 'todo';
            return (
              <li
                key={step.id}
                className={state === 'done' ? 'is-done' : state === 'current' ? 'is-current' : ''}
                aria-current={state === 'current' ? 'step' : undefined}
              >
                <span className="cm-waitsteps__icon" aria-hidden="true">
                  {state === 'done' ? '✓' : String(index + 1)}
                </span>
                <span className="cm-waitsteps__label">
                  {t(step.label)}
                  {state === 'current' ? <span className="cm-waitsteps__state"> · {t('en cours')}</span> : null}
                  {state === 'done' ? <span className="cm-visually-hidden"> {t("(terminé)")}</span> : null}
                </span>
              </li>
            );
          })}
        </ol>
      </section>
    );
  }

  return (
    <section className="cm-rp-card">
      <form
        className="cm-stack"
        style={{ gap: 18 }}
        onSubmit={(event) => {
          event.preventDefault();
          void start(url);
        }}
        noValidate
      >
        <Field
          id="site-url"
          name="url"
          label={t("L’adresse de votre site")}
          hint={t("Une adresse publique, par exemple exemple.fr. Nous lisons l’accueil, les tarifs, les clients et les mentions légales.")}
          placeholder="exemple.fr"
          type="text"
          inputMode="url"
          autoComplete="url"
          autoCapitalize="none"
          spellCheck={false}
          value={url}
          onChange={(event) => {
            setUrl(event.target.value);
            if (error) setError(null);
          }}
          error={error}
          required
          action={
            <Button type="submit" size="lg">
              {t("Auditer mon site")}{' '}</Button>
          }
        />
        <p className="cm-rp-method" style={{ marginTop: 0 }}>
          {t("Gratuit et sans compte. Aucune modification n’est faite sur votre site. Les pages publiques sont lues comme le ferait un visiteur.")}{' '}</p>
      </form>
    </section>
  );
}
