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
  points: 20;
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

export type CriterionState = 'conforme' | 'partiel' | 'absent';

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
  gain: number;
  effort: Effort;
  note: string;
  fixExample: string;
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
}

/* ------------------------------------------------------------------ */
/* Entités persistées                                                  */
/* ------------------------------------------------------------------ */

export interface User {
  id: ID;
  email: string;
  name: string;
  createdAt: ISODate;
  updatedAt: ISODate;
}

export interface Organization {
  id: ID;
  name: string;
  slug: string;
  ownerUserId: ID | null;
  plan: 'gratuit' | 'rapport' | 'pro';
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
  createdAt: ISODate;
}

export interface Report {
  id: ID;
  auditId: ID;
  organizationId: ID | null;
  publicSlug: string;
  publishedAt: ISODate;
  /** Accès complet (payé ou exemple). */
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

export interface Dispute {
  id: ID;
  auditId: ID;
  organizationId: ID | null;
  status: 'ouverte' | 'en_cours' | 'acceptee' | 'refusee';
  message: string;
  createdAt: ISODate;
  resolvedAt: ISODate | null;
  resolutionNote: string | null;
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
  status: 'nouvelle' | 'traitee';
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
}
