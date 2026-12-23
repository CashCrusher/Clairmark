'use client';

import { useActionState } from 'react';
import { Button } from './Button';
import { Field, FieldShell } from './Field';
import { createDisputeAction, type DisputeFormState } from '@/lib/clairmark/server/dispute-actions';

export interface DisputeCriterionOption {
  id: string;
  label: string;
  pillarLabel: string;
}

export function DisputeForm({
  csrf,
  reportId,
  criteria,
}: {
  csrf: string;
  reportId: string;
  criteria: DisputeCriterionOption[];
}) {
  const [state, action, pending] = useActionState(createDisputeAction, {} as DisputeFormState);
  return (
    <form action={action} className="cm-stack" noValidate>
      <input type="hidden" name="csrf" value={csrf} />
      <input type="hidden" name="reportId" value={reportId} />
      {state.error ? (
        <p className="cm-notice cm-notice--error" role="alert">
          {state.error}
        </p>
      ) : null}
      <FieldShell id="dispute-criterion" label="Constat concerné" required>
        <select id="dispute-criterion" name="criterionId" className="cm-input" defaultValue="" required>
          <option value="" disabled>
            Choisissez un critère dans la grille
          </option>
          {criteria.map((c) => (
            <option key={c.id} value={c.id}>
              {c.pillarLabel} — {c.label}
            </option>
          ))}
        </select>
      </FieldShell>
      <FieldShell id="dispute-message" label="Pourquoi ce constat est-il faux ?" required>
        <textarea
          id="dispute-message"
          name="message"
          className="cm-input"
          rows={6}
          minLength={20}
          maxLength={3000}
          required
          placeholder="Décrivez ce que le site montre réellement (section, date, capture, lien)."
        />
      </FieldShell>
      <Field
        id="dispute-email"
        name="email"
        type="email"
        label="Votre e-mail"
        hint="Sert uniquement à vous répondre sur cette contestation."
        autoComplete="email"
        required
        placeholder="vous@exemple.fr"
      />
      <Field
        id="dispute-proof"
        name="proofUrl"
        type="url"
        label="URL de votre preuve (facultatif)"
        hint="Un lien public vers une capture, une page ou un document."
        placeholder="https://"
        autoComplete="url"
      />
      <Button type="submit" block disabled={pending} data-testid="dispute-submit">
        {pending ? 'Envoi…' : 'Envoyer la contestation'}
      </Button>
      <p className="cm-small cm-muted">
        Le rapport publié garde ses constats et son score. La contestation est examinée par Clairmark ; un nouvel audit peut
        créer une nouvelle version du rapport.
      </p>
    </form>
  );
}
