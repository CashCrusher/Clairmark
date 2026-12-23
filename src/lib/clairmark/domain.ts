/**
 * Clairmark — schéma de données du cahier des charges v1.0.
 * Toutes les entités sont prévues dès le socle, même si seules
 * Site / Audit / Constat / Preuve sont écrites par le parcours d'essai.
 */

export type ID = string;
export type ISODate = string;

/* ------------------------------------------------------------------ */
/* Grille de score                                                     */
/* ------------------------------------------------------------------ */

export type PillarId =
  | 'preuve-visible'
  | 'authenticite'
  | 'autorite'
  | 'transparence'
  | 'fraicheur-coherence';

export type Effort = 'faible' | 'moyen' | 'eleve';

export interface Pillar {
  id: PillarId;
  label: string;
  points: number;
  summary: string;
}

export interface GridCriterion {
  /** Identifiant stable (jamais réutilisé pour un autre critère). */
  id: string;
  pillarId: PillarId;
  points: number;
  label: string;
  description: string;
  /** Exemple de correction concret, formulé comme une piste. */
  fixExample: string;
  /** Preuve attendue pour valider le critère. */
  expectedEvidence: string;
  /** Effort estimé pour corriger (sert au tri des freins). */
  effort: Effort;
}

export interface GridVersion {
  id: string;
  version: string;
  /** Date de publication de la grille (AAAA-MM-JJ). */
  date: string;
  label: string;
  pillars: Pillar[];
  criteria: GridCriterion[];
}

export type CriterionState = 'conforme' | 'partiel' | 'absent' | 'non_verifiable';

export interface CriterionResult {
  criterionId: string;
  state: CriterionState;
  earned: number;
  max: number;
  /** Points encore récupérables sur ce critère. */
  recoverable: number;
  note: string;
  evidence: EvidenceDraft[];
}

export interface EvidenceDraft {
  type: 'texte' | 'url' | 'capture';
  sourceUrl: string;
  extract: string;
  /** Sélecteur CSS ou position dans le DOM rendu (preuve localisable). */
  selector?: string;
  /** Position lisible, ex. « écran d'accueil, 1er écran, mobile 390 px ». */
  position?: string;
  /** Capture d'écran réelle recadrée sur l'élément, servie depuis /captures/… */
  image?: string;
  /** Appareil de rendu de la preuve. */
  device?: 'mobile' | 'desktop';
}

/* ------------------------------------------------------------------ */
/* Moteur d'audit                                                      */
/* ------------------------------------------------------------------ */

export type AuditErrorCode =
  | 'url_invalide'
  | 'schema_non_supporte'
  | 'adresse_interne_refusee'
  | 'identifiants_url_refuses'
  | 'robots_interdit'
  | 'inaccessible'
  | 'timeout'
  | 'http_erreur'
  | 'reponse_trop_lourde'
  | 'contenu_non_html'
  | 'trop_de_redirections'
  | 'erreur_interne';

export type PageRole =
  | 'accueil'
  | 'tarifs'
  | 'clients'
  | 'cas-clients'
  | 'mentions-legales'
  | 'cgv'
  | 'confidentialite'
  | 'contact'
  | 'presse'
  | 'autre';

export interface AnalyzedPage {
  url: string;
  role: PageRole;
  httpStatus: number;
  title: string;
  wordCount: number;
  /** Mode de lecture de la page : navigateur (DOM rendu) ou HTML brut (repli). */
  render?: 'navigateur' | 'html_brut';
  /** Appareils utilisés pour cette page. */
  devices?: Array<'mobile' | 'desktop'>;
}

/** Résumé du mode de lecture d'un audit (affiché dans le rapport). */
export interface RenderSummary {
  mode: 'navigateur' | 'html_brut' | 'mixte';
  /** Vrai si au moins une page n'a pas été rendue dans le navigateur. */
  partial: boolean;
  partialReason?: string;
  devices: Array<'mobile' | 'desktop'>;
  confidence: 'haute' | 'moyenne' | 'basse';
}

export interface PillarScore {
  pillarId: PillarId;
  label: string;
  earned: number;
  max: number;
  recoverable: number;
  status: ScoreBandId;
}

export type ScoreBandId = 'solide' | 'a-renforcer' | 'critique';

export interface TopBrake {
  criterionId: string;
  label: string;
  pillarLabel: string;
  /** Points manquants (gain possible) sur ce critère. */
  gain: number;
  /** Impact chiffré sur le score, négatif : -gain. */
  loss: number;
  effort: Effort;
  note: string;
  fixExample: string;
  /** Action concrète en une phrase, avec le gain chiffré (« … : +4 points »). */
  action: string;
  evidence: EvidenceDraft[];
}

export interface AuditOutcome {
  score: number;
  band: ScoreBandId;
  gridVersion: string;
  criteria: CriterionResult[];
  subscores: PillarScore[];
  topBrakes: TopBrake[];
  pages: AnalyzedPage[];
  /** Liens internes vérifiés (diagnostic). */
  links: { url: string; status: number | 'erreur' | 'robots' }[];
  /** Mode de lecture (navigateur ou repli HTML brut). */
  render?: RenderSummary;
}

/* ------------------------------------------------------------------ */
/* Entités persistées                                                  */
/* ------------------------------------------------------------------ */

export type UserRole = 'user' | 'admin';

export interface User {
  id: ID;
  email: string;
  name: string;
  /** Mot de passe haché (scrypt Node), jamais en clair. */
  passwordHash: string;
  /** Rôle admin : attribué uniquement à la création si l'e-mail figure dans CLAIRMARK_ADMIN_EMAIL. */
  role: UserRole;
  createdAt: ISODate;
  updatedAt: ISODate;
}

export interface Session {
  id: ID;
  userId: ID;
  /** Empreinte SHA-256 du jeton de session (le jeton brut n'est que dans le cookie). */
  tokenHash: string;
  createdAt: ISODate;
  lastSeenAt: ISODate;
  expiresAt: ISODate;
  ipHash?: string;
}

export interface PasswordResetToken {
  id: ID;
  userId: ID;
  tokenHash: string;
  /** Lien local de réinitialisation (aucun e-mail n'est envoyé à ce stade). */
  resetPath: string;
  createdAt: ISODate;
  expiresAt: ISODate;
  usedAt: ISODate | null;
}

/**
 * Action du plan d'action, rattachée à l'organisation + au site + au critère
 * (et non à un audit) : elle survit aux relances et garde sa date de cochage.
 * Un critère coché qui passe à réussi sort simplement de la liste des freins.
 */
export interface ChecklistItem {
  id: ID;
  organizationId: ID;
  siteId: ID;
  criterionId: string;
  doneAt: ISODate;
}

export interface Organization {
  id: ID;
  name: string;
  slug: string;
  ownerUserId: ID | null;
  plan: 'gratuit' | 'pro';
  createdAt: ISODate;
  updatedAt: ISODate;
}

export interface Site {
  id: ID;
  organizationId: ID | null;
  /** Origine normalisée, ex. https://exemple.fr */
  url: string;
  domain: string;
  createdAt: ISODate;
  updatedAt: ISODate;
}

export type AuditStatus = 'en_attente' | 'en_cours' | 'termine' | 'erreur';

export type AuditStepId =
  | 'validation'
  | 'robots'
  | 'accueil'
  | 'pages'
  | 'liens'
  | 'analyse'
  | 'score';

export interface AuditProgress {
  step: AuditStepId;
  stepIndex: number;
  stepCount: number;
  detail: string;
}

export interface Audit {
  id: ID;
  siteId: ID;
  organizationId: ID | null;
  /** URL demandée, normalisée. */
  url: string;
  domain: string;
  status: AuditStatus;
  gridVersion: string;
  gridDate: string;
  createdAt: ISODate;
  startedAt?: ISODate;
  completedAt?: ISODate;
  durationMs?: number;
  score: number | null;
  band: ScoreBandId | null;
  subscores: PillarScore[];
  topBrakes: TopBrake[];
  pages: AnalyzedPage[];
  errorCode?: AuditErrorCode;
  errorMessage?: string;
  progress?: AuditProgress;
  /** Empreinte de l'IP (jamais l'IP en clair). */
  ipHash?: string;
  /** Captures d'écran facultatives (si Playwright est disponible). */
  captures?: AuditCapture[];
  /** Mode de lecture de l'audit (navigateur ou repli). */
  render?: RenderSummary;
}

export interface AuditCapture {
  device: 'mobile' | 'desktop';
  label: string;
  file: string;
  /** URL publique relative, ex. /captures/aud_xxx/accueil-mobile.png */
  url: string;
  sourceUrl: string;
}

export interface Finding {
  id: ID;
  auditId: ID;
  criterionId: string;
  state: CriterionState;
  earned: number;
  max: number;
  note: string;
  fixExample: string;
  createdAt: ISODate;
}

export interface Evidence {
  id: ID;
  auditId: ID;
  findingId: ID | null;
  type: 'texte' | 'url' | 'capture';
  sourceUrl: string;
  extract: string;
  selector?: string;
  position?: string;
  image?: string;
  device?: 'mobile' | 'desktop';
  createdAt: ISODate;
}

export interface Report {
  id: ID;
  auditId: ID;
  organizationId: ID | null;
  publicSlug: string;
  publishedAt: ISODate;
  /** Rapport complet accessible à tous (gratuit) : le verrou de paiement n'existe plus. */
  fullAccess: boolean;
  scoreAtPublication: number;
}

export interface Badge {
  id: ID;
  auditId: ID;
  reportId: ID | null;
  organizationId: ID | null;
  issuedAt: ISODate;
  /** Date de fin de validité (90 jours). */
  refreshAfter: ISODate;
  gridVersion: string;
}

export type SubscriptionStatus =
  | 'inactive'
  | 'trialing'
  | 'active'
  | 'past_due'
  | 'canceled';

export interface Subscription {
  id: ID;
  organizationId: ID;
  provider: 'stripe';
  plan: 'rapport' | 'pro';
  status: SubscriptionStatus;
  externalCustomerId: string | null;
  externalSubscriptionId: string | null;
  currentPeriodEnd: ISODate | null;
  createdAt: ISODate;
  updatedAt: ISODate;
}

export type DisputeStatus = 'ouverte' | 'en_cours' | 'sans_suite' | 'corrigee';
export type DisputeResolutionAction = 'sans_suite' | 'reaudite' | 'corrigee';

export interface Dispute {
  id: ID;
  auditId: ID;
  siteId: ID;
  organizationId: ID | null;
  /** Critère contesté (id de la grille). */
  criterionId: string;
  /** Explication de la personne qui conteste. */
  message: string;
  email: string;
  /** URL d'une preuve fournie par la personne (facultative). */
  proofUrl: string | null;
  /** « ouverte » et « en_cours » affichent le bandeau d'examen sur le rapport public. */
  status: DisputeStatus;
  resolutionAction: DisputeResolutionAction | null;
  resolutionNote: string | null;
  /** E-mail de l'admin qui a traité la contestation, et date du traitement. */
  handledBy: string | null;
  handledAt: ISODate | null;
  /** Nouvel audit créé quand la contestation a déclenché une re-audit (nouvelle version du rapport). */
  reauditAuditId: ID | null;
  createdAt: ISODate;
  resolvedAt: ISODate | null;
}

export interface ContactRequest {
  id: ID;
  name: string;
  email: string;
  subject: string;
  message: string;
  site: string | null;
  /** Empreinte de l'IP (jamais l'IP en clair). */
  ipHash: string;
  status: 'nouvelle' | 'lue' | 'traitee';
  createdAt: ISODate;
}

export interface RateLimitEvent {
  id: ID;
  scope: 'ip' | 'domaine';
  key: string;
  at: ISODate;
}

/* ------------------------------------------------------------------ */
/* Base de données locale (fichier JSON)                               */
/* ------------------------------------------------------------------ */

export interface Database {
  schemaVersion: 1;
  users: User[];
  organizations: Organization[];
  sites: Site[];
  audits: Audit[];
  findings: Finding[];
  evidence: Evidence[];
  gridVersions: GridVersion[];
  reports: Report[];
  badges: Badge[];
  subscriptions: Subscription[];
  disputes: Dispute[];
  contactRequests: ContactRequest[];
  rateLimitEvents: RateLimitEvent[];
  sessions: Session[];
  passwordResetTokens: PasswordResetToken[];
  checklistItems: ChecklistItem[];
}
