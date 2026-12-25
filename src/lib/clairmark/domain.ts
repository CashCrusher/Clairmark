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
  // Grille v2 (historique)
  | 'preuve-visible'
  | 'authenticite'
  | 'autorite'
  | 'transparence'
  | 'fraicheur-coherence'
  // Grille v3 (historique)
  | 'credibilite-editeur'
  | 'avis-temoignages'
  | 'qualite-service'
  | 'cookies-vie-privee'
  | 'securite-donnees'
  | 'mise-en-page'
  // Grille v4 (en vigueur)
  | 'clarte-offre'
  | 'preuve-sociale'
  | 'transparence-confiance'
  | 'experience-service';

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

/* ------------------------- Découverte & recherche ------------------------- */

export interface PageProbe {
  url: string;
  status: number | 'erreur' | 'robots';
  role: PageRole;
  source: 'lien' | 'url-probable';
}

export interface SiteDigestPage {
  url: string;
  role: PageRole;
  title: string;
  httpStatus: number;
  wordCount: number;
  /** Extraits exacts (sous-chaînes normalisées du texte de la page) pour l'analyse IA. */
  excerpts: string[];
  /** Texte normalisé complet (borné) pour vérifier les citations et les contradictions. */
  text: string;
}

export interface SiteDigest {
  pages: SiteDigestPage[];
}

export type WebSearchConfidence = 'high' | 'medium' | 'low';

export interface WebSearchHit {
  url: string;
  title: string;
  snippet: string;
  /** Type de source d'après le domaine. */
  platform: 'trustpilot' | 'g2' | 'capterra' | 'producthunt' | 'google' | 'appstore' | 'linkedin' | 'crunchbase' | 'wikipedia' | 'social' | 'forum' | 'presse' | 'mention';
  platformLabel: string;
  /** Statut HTTP de la page vérifiée (ou « erreur »). */
  httpStatus: number | 'erreur';
  /** Date de la recherche/vérification (ISO). */
  checkedAt: ISODate;
  /** Preuve que la page parle bien de la même entreprise. */
  verified: boolean;
  matchedBy: string;
  query: string;
  /** Note externe lisible si trouvée (ex. « 4,8/5 »). */
  rating?: string;
  /** Nombre d'avis externes si lisible (ex. 320). */
  reviewCount?: number;
  /** Niveau de confiance de la trace : page chargée + domaine (haute), nom seul ou accès bloqué (moyenne), extrait seul (faible). */
  confidence?: WebSearchConfidence;
}

/** Existence et ancienneté du domaine lues via RDAP (source publique gratuite). */
export interface WebDomainInfo {
  domain: string;
  sourceUrl: string;
  checkedAt: ISODate;
  status: 'ok' | 'indisponible' | 'erreur';
  registeredAt?: string;
  ageYears?: number;
  registrar?: string;
  note: string;
}

/** Résultat trouvé par le moteur mais dont l'identité n'a pas pu être confirmée. */
export interface WebSearchUnverified {
  url: string;
  platformLabel: string;
  status: number | 'erreur';
  reason: string;
}

/** État d'une source de recherche interrogée (moteur, plateforme, API). */
export interface WebSearchProviderStatus {
  id: 'bing' | 'hackernews' | 'rdap';
  label: string;
  /** `ok` : source interrogée ; `erreur` : source bloquée ou en échec ; `ignore` : non interrogée (limite de temps). */
  status: 'ok' | 'erreur' | 'ignore';
  /** Nombre de résultats bruts renvoyés par la source (avant filtrage d'identité). */
  items: number;
  /** Erreurs lisibles (HTTP, réseau, délai), sans secret. */
  errors: string[];
}

export interface WebSearchReport {
  searchedAt: ISODate;
  brand: string;
  domain: string;
  queries: string[];
  /** Toutes les pages vérifiées (identité confirmée par domaine ou nom). */
  hits: WebSearchHit[];
  /** Vrai si aucune trace publique vérifiée n'a été trouvée. */
  absent: boolean;
  /** Vrai si la recherche n'a pas permis de conclure (sources vides, bloquées ou hors sujet). */
  inconclusive?: boolean;
  /** Sources réellement interrogées et leur état. */
  providers?: WebSearchProviderStatus[];
  /** Phrase prête à afficher (date + recherches faites, ou traces trouvées). */
  summary: string;
  /** Erreurs de recherche (moteur bloqué, délai) pour rester honnête. */
  searchErrors: string[];
  /** Domaine : date d'enregistrement et ancienneté (RDAP), ou raison honnête si indisponible. */
  domainInfo?: WebDomainInfo;
  /** Liens trouvés mais dont l'identité ou le chargement n'a pas pu être confirmé. */
  unverified?: WebSearchUnverified[];
  /** Vrai si le rapport vient du cache (recherche non rejouée). */
  cached?: boolean;
}

export interface AiProofFinding {
  text: string;
  refs: string[];
  /** URL de la page source, ou « recherche-en-ligne ». Vide si non mesuré. */
  sourceUrl: string;
  /** Citation exacte (sous-chaîne du contenu de la page ou du résultat web). */
  quote: string;
}

export interface AiQuestionFinding extends AiProofFinding {
  question: string;
}

export interface AiQualitativeAnalysis {
  /** Ce que l'acheteur croit en lisant l'accueil. */
  belief: AiProofFinding;
  /** Ce qui contredit cette croyance ailleurs sur le site. */
  contradictions: AiProofFinding[];
  /** Questions d'acheteur sans réponse sur le site. */
  unansweredQuestions: AiQuestionFinding[];
  /** Incohérences entre pages (prix, promesses, dates, engagements). */
  inconsistencies: AiProofFinding[];
  /** Promesses non prouvées (« n°1 », « +200 % », « des milliers de clients »). */
  unprovenPromises: AiProofFinding[];
  /** Ce qui manque pour décider d'acheter, classé par impact décroissant. */
  decisionGaps: AiProofFinding[];
}

export type AiAngleId =
  | 'promise_clarity'
  | 'message_coherence'
  | 'social_proof_quality'
  | 'people_company_credibility'
  | 'tone'
  | 'conversion_friction'
  | 'grid_gaps';

/** Constat multi-angles : sourcé (citation exacte) ou « non mesuré » (aucun point, aucune invention). */
export interface AiAngleFinding extends AiProofFinding {
  angle: AiAngleId;
}

export type AiExtraProofKind =
  | 'testimonial'
  | 'case_study'
  | 'rating'
  | 'legal_mention'
  | 'guarantee'
  | 'certification'
  | 'press'
  | 'social_profile'
  | 'other';

/** Preuve supplémentaire relevée par l'IA : toujours vérifiée par citation exacte. */
export interface AiExtraProof extends AiProofFinding {
  kind: AiExtraProofKind;
  criterionId?: string;
}

export interface AiSynthesis {
  overview: AiCitation;
  strengths: AiCitation[];
  weaknesses: AiCitation[];
  /** Ce qui coûte des points, rattaché aux critères perdus. */
  costliest: AiCitation[];
}

export interface AiPillarInsight extends AiProofFinding {
  pillarId: string;
}

export interface AiWebInsight extends AiProofFinding {
  checkedAt?: ISODate;
  confidence?: WebSearchConfidence;
}

export interface AiPageReadingFinding {
  angle: AiAngleId;
  text: string;
  refs: string[];
  /** Citation exacte copiée du texte de la page. */
  quote: string;
  severity: 'high' | 'medium' | 'low';
}

export interface AiPageReading {
  url: string;
  role: PageRole;
  title: string;
  readAt: ISODate;
  findings: AiPageReadingFinding[];
  missing: string[];
  provider: string;
  model: string;
}

export interface AiWebResearch {
  searchedAt: ISODate;
  queries: string[];
  hits: WebSearchHit[];
  errors: string[];
}

export interface AuditOutcome {
  score: number;
  band: ScoreBandId;
  gridVersion: string;
  /** Type de site détecté (ou fourni) : ajuste les poids des piliers. */
  siteType?: 'saas' | 'ecommerce' | 'agence' | 'local' | 'generic';
  criteria: CriterionResult[];
  subscores: PillarScore[];
  topBrakes: TopBrake[];
  pages: AnalyzedPage[];
  /** Liens internes vérifiés (diagnostic). */
  links: { url: string; status: number | 'erreur' | 'robots' }[];
  /** Mode de lecture (navigateur ou repli HTML brut). */
  render?: RenderSummary;
  /** Pages analysées et extraits exacts pour l'analyse qualitative. */
  digest?: SiteDigest;
  /** Recherche en ligne réelle (gratuite) sur la marque et le domaine. */
  webSearch?: WebSearchReport;
  /** Sondes d'URLs probables et statuts constatés. */
  probes?: PageProbe[];
}

/* ------------------------------------------------------------------ */
/* Entités persistées                                                  */
/* ------------------------------------------------------------------ */

export type UserRole = 'user' | 'admin';

export interface User {
  /** Identifiant Supabase Auth (auth.users.id). Aucun mot de passe n'est stocké ici. */
  id: ID;
  email: string;
  name: string;
  /** Rôle admin : attribué uniquement si l'e-mail figure dans CLAIRMARK_ADMIN_EMAIL. */
  role: UserRole;
  /** Langue enregistrée dans les paramètres du compte (cookie cm_locale). */
  locale?: 'en' | 'fr' | 'he';
  createdAt: ISODate;
  updatedAt: ISODate;
}

export interface AdminLogEntry {
  id: ID;
  adminEmail: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  details: Record<string, unknown> | null;
  createdAt: ISODate;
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
  plan: 'gratuit' | 'pro' | 'agence';
  /** Site suivi mis en avant dans l’espace (paramètres de l’organisation). */
  primarySiteId?: ID | null;
  createdAt: ISODate;
  updatedAt: ISODate;
}

export interface WidgetConfig {
  /** Thème du widget embarqué. */
  theme?: 'auto' | 'light' | 'dark';
  /** Format d'affichage. */
  format?: 'compact' | 'full';
  /** Style de bordure. */
  style?: 'rounded' | 'sharp' | 'pill';
  /** Couleur principale (hex). */
  color?: string;
  /** Couleur de fond (hex ou 'transparent'). */
  background?: string;
  /** Fond transparent. */
  transparent?: boolean;
}

export interface Site {
  id: ID;
  organizationId: ID | null;
  /** Origine normalisée, ex. https://exemple.fr */
  url: string;
  domain: string;
  createdAt: ISODate;
  updatedAt: ISODate;
  /** Clé publique du widget auto-actualisé (préfixe st_), uniquement pour les sites Pro et Agence. */
  widgetKey?: string | null;
  /** Personnalisation persistée du widget embarqué (thème, format, style, couleur, fond, transparence). */
  widgetConfig?: WidgetConfig | null;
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
  /** Durée du moteur de règles seul (hors analyse IA), en ms. */
  ruleDurationMs?: number;
  /** Type de site retenu pour la pondération de la grille v4. */
  siteType?: 'saas' | 'ecommerce' | 'agence' | 'local' | 'generic';
  /** Langue de rédaction demandée pour le rapport IA (anglais par défaut). */
  locale?: 'fr' | 'en' | 'he';
  /** Analyse qualitative par IA (commentaire uniquement, ne modifie jamais le score). */
  aiAnalysis?: AiAnalysis;
  /** Recherche en ligne réelle (URL, date, statut HTTP, vérification d'identité). */
  webSearch?: WebSearchReport;
  /** Pages analysées et sondes de découverte (diagnostic). */
  digest?: SiteDigest;
  probes?: PageProbe[];
}

/* ------------------------------ Analyse IA -------------------------------- */

export interface AiCitation {
  /** Phrase de l'IA. */
  text: string;
  /** Critères (ids) qui justifient la phrase. */
  refs: string[];
}

export interface AiHomepageReading {
  promise: AiCitation;
  clarity10s: AiCitation;
  jargon: AiCitation;
  clichesIA: AiCitation;
  missingToBelieve: AiCitation;
}

export interface AiActionItem {
  criterionId: string;
  label: string;
  gain: number;
  action: string;
  refs: string[];
  /** `ia` si la formulation vient du modèle, `regles` si complétée par la règle du critère. */
  source: 'ia' | 'regles';
}

/** Une tentative de fournisseur IA, journalisée par étape (sans secret). */
export interface AiStageAttempt {
  provider: string;
  model: string;
  attempt: number;
  ok: boolean;
  httpStatus?: number;
  error?: string;
  durationMs?: number;
}

/** Journal d'une étape de l'analyse IA : tentatives, fournisseurs ignorés, durée. */
export interface AiStageLog {
  stage: 'lecture_page' | 'plan_requetes' | 'synthese';
  /** Page lue ou cible de l'étape. */
  target?: string;
  startedAt: ISODate;
  durationMs: number;
  attempts: AiStageAttempt[];
  /** Fournisseurs non appelés et pourquoi (cooldown, limite par minute, etc.). */
  skipped: string[];
  /** Erreur finale de l'étape si elle a échoué. */
  error?: string;
}

export interface AiAnalysisOk {
  status: 'ok';
  provider: string;
  providerLabel: string;
  model: string;
  generatedAt: ISODate;
  /** Temps ajouté par l'analyse IA, en ms. */
  durationMs: number;
  homepage: AiHomepageReading;
  summary: AiCitation[];
  actionPlan: AiActionItem[];
  /** Analyse qualitative sourcée (absente des analyses IA de l'étape 15). */
  qualitative?: AiQualitativeAnalysis;
  /** Synthèse rédigée : vue d'ensemble, points forts, points faibles, ce qui coûte des points. */
  synthesis?: AiSynthesis;
  /** Lecture multi-angles du site, chaque constat sourcé ou marqué « non mesuré ». */
  angles?: AiAngleFinding[];
  /** Preuves supplémentaires relevées et vérifiées par citation exacte (aucun point ajouté au score). */
  extraProofs?: AiExtraProof[];
  /** Lecture IA par pilier de la grille, avec citation exacte. */
  pillarInsights?: AiPillarInsight[];
  /** Ce que dit le web, sourcé et daté. */
  webInsights?: AiWebInsight[];
  /** Lecture IA page par page (pages clés découpées : accueil, tarifs, clients, à propos). */
  pageReadings?: AiPageReading[];
  /** Recherche web complémentaire lancée par l'IA (hors score, sources datées). */
  webResearch?: AiWebResearch;
  /** Pages clés qui n'ont pas pu être lues par l'IA (limite de temps, réponse invalide). */
  pageReadingFailures?: string[];
  /** Nombre de constats IA sans citation vérifiée : écartés et marqués non mesurés. */
  droppedUnsourced?: number;
  /** Journal par étape : quel fournisseur a répondu, échoué ou été ignoré, et en combien de temps. */
  stageLogs?: AiStageLog[];
  /** Diagnostic interne agrégé (une ligne par tentative ou fournisseur ignoré). */
  attemptNotes?: string[];
}

export interface AiAnalysisRulesOnly {
  status: 'rules_only';
  generatedAt: ISODate;
  durationMs: number;
  reason: string;
  /** Diagnostic interne : ce que chaque fournisseur a répondu, sans secret. */
  attemptNotes?: string[];
  /** Journal par étape : quel fournisseur a répondu, échoué ou été ignoré, et en combien de temps. */
  stageLogs?: AiStageLog[];
}

export type AiAnalysis = AiAnalysisOk | AiAnalysisRulesOnly;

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
  provider: 'stripe' | 'whop';
  plan: 'rapport' | 'pro' | 'agence';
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
  checklistItems: ChecklistItem[];
  adminLog: AdminLogEntry[];
}
