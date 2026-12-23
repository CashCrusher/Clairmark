import { describe, expect, it } from 'vitest';
import {
  CRITERIA,
  CRITERIA_BY_ID,
  GRID_DATE,
  GRID_DATE_FR,
  GRID_LABEL,
  GRID_V2,
  GRID_VERSION,
  MAX_SCORE,
  PILLARS,
  criteriaOfPillar,
} from '@/lib/clairmark/grid';
import {
  BADGE_REFRESH_DAYS,
  NAMED_PROOF_FLOOR,
  SCORE_BANDS,
  badgeText,
  bandForScore,
  formatAuditDate,
  pillarScores,
  recoverableTotal,
  refreshDate,
  scoreWithLabel,
  summarizeScore,
  topBrakes,
} from '@/lib/clairmark/scoring';
import type { CriterionResult } from '@/lib/clairmark/domain';

function result(criterionId: string, earned: number, state?: CriterionResult['state']): CriterionResult {
  const def = CRITERIA_BY_ID.get(criterionId)!;
  const st = state ?? (earned >= def.points ? 'conforme' : earned > 0 ? 'partiel' : 'absent');
  return {
    criterionId,
    state: st,
    earned,
    max: def.points,
    recoverable: st === 'non_verifiable' ? 0 : def.points - earned,
    note: '',
    evidence: [],
  };
}

describe('Grille v2', () => {
  it('est datée et versionnée', () => {
    expect(GRID_VERSION).toBe('v2');
    expect(GRID_DATE).toBe('2026-12-23');
    expect(GRID_DATE_FR).toBe('23.12.2026');
    expect(GRID_LABEL).toBe('Grille v2 · 23.12.2026');
    expect(GRID_V2.label).toBe(GRID_LABEL);
  });

  it('totalise exactement 100 points sur 5 piliers pondérés (29/26/15/16/14)', () => {
    expect(PILLARS).toHaveLength(5);
    expect(PILLARS.map((p) => p.points)).toEqual([29, 26, 15, 16, 14]);
    for (const pillar of PILLARS) {
      const sum = criteriaOfPillar(pillar.id).reduce((s, c) => s + c.points, 0);
      expect(sum, pillar.id).toBe(pillar.points);
    }
    expect(CRITERIA.reduce((s, c) => s + c.points, 0)).toBe(MAX_SCORE);
  });

  it('attribue les points exacts de la grille v2 (21 critères)', () => {
    const expected: Record<string, number> = {
      'pv.preuve-premier-ecran': 5,
      'pv.temoignages-pres-cta': 4,
      'pv.formats-variés': 7,
      'pv.lisibilite-mobile': 13,
      'pr.temoignages-nominatifs': 14,
      'pr.lien-verifiable': 6,
      'pr.date': 1,
      'pr.photo-video': 2,
      'pr.preuves-visuelles': 3,
      'ao.logos': 10,
      'ao.etudes-cas': 2,
      'ao.presse-certifications': 3,
      'fc.preuves-recentes': 2,
      'fc.chiffres-coherents': 9,
      'fc.liens-fonctionnels': 5,
      'tr.provenance-preuves': 4,
      'tr.confidentialite': 2,
      'tr.identite-editeur': 3,
      'tr.contact-reel': 2,
      'tr.conditions-remboursement': 1,
      'tr.coherence-prix': 2,
    };
    expect(CRITERIA).toHaveLength(Object.keys(expected).length);
    expect(CRITERIA).toHaveLength(21);
    for (const [id, points] of Object.entries(expected)) {
      expect(CRITERIA_BY_ID.get(id)?.points, id).toBe(points);
    }
  });

  it('ne contient plus d’exigence française de mentions légales et CGV', () => {
    const ids = CRITERIA.map((c) => c.id);
    const labels = CRITERIA.map((c) => `${c.label} ${c.description}`).join(' ').toLowerCase();
    expect(ids).not.toContain('tr.mentions-cgv');
    expect(ids).not.toContain('tr.methode-controle-avis');
    expect(labels).not.toContain('mentions légales et cgv');
    // Page de confidentialité, identité de l'éditeur, contact réel, conditions/remboursement, cohérence prix.
    for (const id of ['tr.confidentialite', 'tr.identite-editeur', 'tr.contact-reel', 'tr.conditions-remboursement', 'tr.coherence-prix']) {
      expect(ids).toContain(id);
    }
  });

  it('pèse les critères administratifs à 10 points sur 100', () => {
    const admin = ['tr.confidentialite', 'tr.identite-editeur', 'tr.contact-reel', 'tr.conditions-remboursement', 'tr.coherence-prix'];
    const points = admin.reduce((sum, id) => sum + (CRITERIA_BY_ID.get(id)?.points ?? 0), 0);
    expect(points).toBe(10);
  });

  it('donne le poids principal à la preuve sociale réelle (visible + réelles ≥ 50)', () => {
    const proof = ['preuve-visible', 'authenticite'].reduce(
      (sum, id) => sum + PILLARS.find((p) => p.id === id)!.points,
      0,
    );
    expect(proof).toBeGreaterThanOrEqual(50);
    // La provenance des preuves coûte peu (4 points) et n'est pas un pilier entier.
    expect(CRITERIA_BY_ID.get('tr.provenance-preuves')?.points).toBe(4);
    expect(CRITERIA_BY_ID.get('pr.temoignages-nominatifs')?.points).toBeGreaterThan(
      CRITERIA_BY_ID.get('ao.logos')!.points,
    );
  });

  it('a des identifiants uniques et des champs complets (aucun critère bloquant)', () => {
    const ids = CRITERIA.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const c of CRITERIA) {
      expect(c.label.length).toBeGreaterThan(3);
      expect(c.description.length).toBeGreaterThan(20);
      expect(c.fixExample.length).toBeGreaterThan(20);
      expect(c.expectedEvidence.length).toBeGreaterThan(10);
      expect(['faible', 'moyen', 'eleve']).toContain(c.effort);
      expect(c.points).toBeGreaterThan(0);
    }
  });
});

describe('Seuils et libellés', () => {
  it('applique Solide 70-100, À renforcer 40-69, Critique 0-39', () => {
    expect(bandForScore(0).label).toBe('Critique');
    expect(bandForScore(39).label).toBe('Critique');
    expect(bandForScore(40).label).toBe('À renforcer');
    expect(bandForScore(69).label).toBe('À renforcer');
    expect(bandForScore(70).label).toBe('Solide');
    expect(bandForScore(100).label).toBe('Solide');
    expect(SCORE_BANDS.map((b) => b.label)).toEqual(['Solide', 'À renforcer', 'Critique']);
  });

  it('affiche toujours le chiffre avec son libellé', () => {
    expect(scoreWithLabel(84)).toBe('84/100 · Solide');
    expect(scoreWithLabel(60)).toBe('60/100 · À renforcer');
    expect(scoreWithLabel(12)).toBe('12/100 · Critique');
  });

  it('borne le score entre 0 et 100', () => {
    expect(bandForScore(150).label).toBe('Solide');
    expect(bandForScore(-5).label).toBe('Critique');
  });
});

describe('Agrégats de score', () => {
  it('calcule le global, les 5 sous-scores pondérés et les freins avec impact et action', () => {
    const criteria = CRITERIA.map((c) => result(c.id, c.id === 'ao.etudes-cas' ? 0 : c.points));
    const summary = summarizeScore(criteria);
    expect(summary.score).toBe(98);
    expect(summary.band.label).toBe('Solide');
    expect(summary.gridVersion).toBe('v2');
    expect(summary.subscores).toHaveLength(5);
    expect(summary.subscores.find((s) => s.pillarId === 'autorite')).toMatchObject({ earned: 13, max: 15, recoverable: 2 });
    expect(summary.topBrakes).toHaveLength(1);
    expect(summary.topBrakes[0].criterionId).toBe('ao.etudes-cas');
    expect(summary.topBrakes[0].gain).toBe(2);
    expect(summary.topBrakes[0].loss).toBe(-2);
    expect(summary.topBrakes[0].action).toContain('+2 points');
    expect(summary.recoverable).toBe(2);
  });

  it('trie les freins par rapport gain / effort puis par gain', () => {
    const criteria = CRITERIA.map((c) => result(c.id, 0));
    const brakes = topBrakes(criteria, 3);
    expect(brakes).toHaveLength(3);
    // pr.temoignages-nominatifs = 14/1 = 14 ; pv.lisibilite-mobile = 13/1 = 13 ;
    // pr.lien-verifiable = 6/1 = 6 ; pv.formats-variés = 7/2 = 3,5 (effort moyen).
    expect(brakes.map((b) => b.criterionId)).toEqual([
      'pr.temoignages-nominatifs',
      'pv.lisibilite-mobile',
      'pr.lien-verifiable',
    ]);
    expect(brakes.map((b) => b.gain)).toEqual([14, 13, 6]);
    for (const b of brakes) {
      expect(b.loss).toBe(-b.gain);
      expect(b.action).toBe(`${b.fixExample} : +${b.gain} point${b.gain > 1 ? 's' : ''}`);
    }
  });

  it('ne propose pas de frein quand tout est conforme', () => {
    const criteria = CRITERIA.map((c) => result(c.id, c.points));
    const summary = summarizeScore(criteria);
    expect(summary.score).toBe(100);
    expect(summary.topBrakes).toHaveLength(0);
    expect(summary.recoverable).toBe(0);
    expect(pillarScores(criteria).every((p) => p.status === 'solide')).toBe(true);
  });

  it('est déterministe (même entrée → même sortie)', () => {
    const criteria = CRITERIA.map((c, i) => result(c.id, i % 3 === 0 ? 0 : Math.floor(c.points / 2)));
    expect(JSON.stringify(summarizeScore(criteria))).toBe(JSON.stringify(summarizeScore(criteria)));
  });
});

describe('Plan d’action vrai', () => {
  it('total récupérable = somme exacte des points manquants par critère', () => {
    const criteria = CRITERIA.map((c, i) => result(c.id, i % 2 === 0 ? 0 : Math.max(0, c.points - (i % 4))));
    const expected = criteria.reduce((sum, c) => sum + (c.max - c.earned), 0);
    expect(recoverableTotal(criteria)).toBe(expected);
    expect(summarizeScore(criteria).recoverable).toBe(expected);
    // Également avec des critères non vérifiables : ils restent à 0 point et hors potentiel.
    const withNV = criteria.map((c) =>
      c.criterionId === 'tr.coherence-prix' ? result(c.criterionId, 0, 'non_verifiable') : c,
    );
    const expectedNV = withNV.reduce((sum, c) => sum + (c.state === 'non_verifiable' ? 0 : c.max - c.earned), 0);
    expect(recoverableTotal(withNV)).toBe(expectedNV);
    expect(expectedNV).toBe(expected - CRITERIA_BY_ID.get('tr.coherence-prix')!.points);
  });

  it('un critère non vérifiable vaut 0 point expliqué et ne gonfle pas le potentiel ni les freins', () => {
    const criteria = CRITERIA.map((c) =>
      c.id === 'tr.conditions-remboursement' ? result(c.id, 0, 'non_verifiable') : result(c.id, c.points),
    );
    const summary = summarizeScore(criteria);
    expect(summary.recoverable).toBe(0);
    expect(summary.topBrakes).toHaveLength(0);
    expect(summary.subscores.find((s) => s.pillarId === 'transparence')).toMatchObject({ earned: 13, max: 14, recoverable: 1 });
    // Même non vérifiable, il reste un frein potentiel ? Non : ignoré.
    expect(topBrakes(criteria).map((b) => b.criterionId)).not.toContain('tr.conditions-remboursement');
  });

  it('un site avec ≥ 3 témoignages nominatifs n’est jamais classé Critique (plancher 40)', () => {
    const criteria = CRITERIA.map((c) =>
      result(c.id, c.id === 'pr.temoignages-nominatifs' ? c.points : 0),
    );
    expect(criteria.reduce((s, c) => s + c.earned, 0)).toBe(14);
    const summary = summarizeScore(criteria);
    expect(summary.score).toBe(NAMED_PROOF_FLOOR);
    expect(summary.score).toBe(40);
    expect(summary.band.label).toBe('À renforcer');
    expect(bandForScore(summary.score).id).not.toBe('critique');
  });

  it('sans preuve nominative, un site sans preuve reste sous 40', () => {
    const criteria = CRITERIA.map((c) => result(c.id, c.id === 'tr.contact-reel' ? 2 : 0));
    const summary = summarizeScore(criteria);
    expect(summary.score).toBe(2);
    expect(summary.band.label).toBe('Critique');
  });
});

describe('Dates et badge', () => {
  it('formate la date au format 22.12.2026', () => {
    expect(formatAuditDate('2026-12-22T10:00:00.000Z')).toBe('22.12.2026');
  });

  it('compose le texte du badge avec date, score et appel à l’action', () => {
    const text = badgeText({ score: 84, auditedAt: '2026-12-22T10:00:00.000Z', now: new Date('2027-01-10T10:00:00.000Z') });
    expect(text.full).toBe('Clairmark · Audité le 22.12.2026 · 84/100 · Calculer le vôtre →');
    expect(text.stale).toBe(false);
  });

  it('affiche « à actualiser » après 90 jours', () => {
    const auditedAt = '2026-12-22T10:00:00.000Z';
    expect(BADGE_REFRESH_DAYS).toBe(90);
    expect(refreshDate(auditedAt).toISOString()).toBe('2027-03-22T10:00:00.000Z');
    const stale = badgeText({ score: 84, auditedAt, now: new Date('2027-03-23T10:00:00.000Z') });
    expect(stale.stale).toBe(true);
    expect(stale.full).toBe('Clairmark · Audité le 22.12.2026 · 84/100 · à actualiser · Calculer le vôtre →');
  });
});
