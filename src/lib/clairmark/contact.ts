/** Sujets du formulaire de contact (module neutre, partagé client/serveur). */
export const CONTACT_SUBJECTS = [
  { id: 'question-generale', label: 'Question générale' },
  { id: 'agence', label: 'Offre agence' },
  { id: 'contestation', label: 'Contestation d’un score' },
  { id: 'retrait', label: 'Demande de retrait' },
  { id: 'donnees-personnelles', label: 'Données personnelles' },
  { id: 'facturation', label: 'Facturation et offres payantes' },
  { id: 'partenariat', label: 'Presse ou partenariat' },
  { id: 'autre', label: 'Autre sujet' },
] as const;

export const CONTACT_SUBJECT_IDS: string[] = CONTACT_SUBJECTS.map((s) => s.id);
