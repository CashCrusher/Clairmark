import { describe, expect, it } from 'vitest';
import {
  CRITERIA,
  CRITERIA_BY_ID,
  GRID_DATE,
  GRID_DATE_FR,
  GRID_LABEL,
  GRID_V1,
  GRID_VERSION,
  MAX_SCORE,
  PILLARS,
  criteriaOfPillar,
} from '@/lib/clairmark/grid';
import {
  BADGE_REFRESH_DAYS,
  SCORE_BANDS,
  badgeText,
  bandForScore,
  formatAuditDate,
  pillarScores,
  refreshDate,
  scoreWithLabel,
  summarizeScore,
  topBrakes,
} from '@/lib/clairmark/scoring';
import type { CriterionResult } from '@/lib/clairmark/domain';

function result(criterionId: string, earned: number): CriterionResult {
  const def = CRITERIA_BY_ID.get(criterionId)!;
  return {
    criterionId,
    state: earned >= def.points ? 'conforme' : earned > 0 ? 'partiel' : 'absent',
    earned,
    max: def.points,
    recoverable: def.points - earned,
    note: '',
    evidence: [],
  };
}

describe('Grille v1', () => {
  it('est datée et versionnée', () => {
    expect(GRID_VERSION).toBe('v1');
    expect(GRID_DATE).toBe('2026-12-22');
    expect(GRID_DATE_FR).toBe('22.12.2026');
    expect(GRID_LABEL).toBe('Grille v1 · 22.12.2026');
    expect(GRID_V1.label).toBe(GRID_LABEL);
  });

  it('totalise exactement 100 points sur 5 piliers de 20', () => {
    expect(PILLARS).toHaveLength(5);
    for (const pillar of PILLARS) {
      expect(pillar.points).toBe(20);
      const sum = criteriaOfPillar(pillar.id).reduce((s, c) => s + c.points, 0);
      expect(sum).toBe(20);
    }
    expect(CRITERIA.reduce((s, c) => s + c.points, 0)).toBe(MAX_SCORE);
  });

  it('attribue les points exacts du cahier des charges', () => {
    const expected: Record<string, number> = {
      'pv.preuve-premier-ecran': 6,
      'pv.temoignages-pres-cta': 5,
      'pv.formats-variés': 4,
      'pv.lisibilite-mobile': 5,
      'au.nom-fonction': 6,
      'au.photo-video': 4,
      'au.lien-verifiable': 6,
      'au.date': 4,
      'ao.logos-reliés-preuve': 6,
      'ao.etudes-cas-chiffrees': 8,
      'ao.presse-certifications': 6,
      'tr.mentions-cgv': 6,
      'tr.confidentialite': 4,
      'tr.methode-controle-avis': 6,
      'tr.contact-identifiable': 4,
      'fc.preuves-recentes': 8,
      'fc.chiffres-coherents': 7,
      'fc.liens-fonctionnels': 5,
    };
    expect(CRITERIA).toHaveLength(Object.keys(expected).length);
    for (const [id, points] of Object.entries(expected)) {
      expect(CRITERIA_BY_ID.get(id)?.points, id).toBe(points);
    }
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
  it('applique Solide 75-100, À renforcer 50-74, Critique 0-49', () => {
    expect(bandForScore(0).label).toBe('Critique');
    expect(bandForScore(49).label).toBe('Critique');
    expect(bandForScore(50).label).toBe('À renforcer');
    expect(bandForScore(74).label).toBe('À renforcer');
    expect(bandForScore(75).label).toBe('Solide');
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
  it('calcule le global, les 5 sous-scores et les 3 freins', () => {
    const criteria = CRITERIA.map((c) => result(c.id, c.id === 'ao.etudes-cas-chiffrees' ? 0 : c.points));
    const summary = summarizeScore(criteria);
    expect(summary.score).toBe(92);
    expect(summary.band.label).toBe('Solide');
    expect(summary.gridVersion).toBe('v1');
    expect(summary.subscores).toHaveLength(5);
    expect(summary.subscores.find((s) => s.pillarId === 'autorite')).toMatchObject({ earned: 12, max: 20, recoverable: 8 });
    expect(summary.topBrakes).toHaveLength(1);
    expect(summary.topBrakes[0].criterionId).toBe('ao.etudes-cas-chiffrees');
    expect(summary.topBrakes[0].gain).toBe(8);
  });

  it('trie les freins par rapport gain / effort puis par gain', () => {
    const criteria = CRITERIA.map((c) => result(c.id, 0));
    const brakes = topBrakes(criteria, 3);
    expect(brakes).toHaveLength(3);
    // 6 pts / effort faible = 6 pour pv.preuve-premier-ecran, au.nom-fonction et au.lien-verifiable
    // (départage par gain puis ordre de la grille) ; fc.chiffres-coherents = 7 / 2 = 3,5 ;
    // ao.etudes-cas-chiffrees = 8 / 3 = 2,67.
    expect(brakes.map((b) => b.criterionId)).toEqual([
      'pv.preuve-premier-ecran',
      'au.nom-fonction',
      'au.lien-verifiable',
    ]);
    expect(brakes.map((b) => b.gain)).toEqual([6, 6, 6]);
    for (let i = 1; i < brakes.length; i += 1) {
      expect(brakes[i - 1].gain).toBeGreaterThanOrEqual(brakes[i].gain - 2);
    }
  });

  it('ne propose pas de frein quand tout est conforme', () => {
    const criteria = CRITERIA.map((c) => result(c.id, c.points));
    const summary = summarizeScore(criteria);
    expect(summary.score).toBe(100);
    expect(summary.topBrakes).toHaveLength(0);
    expect(pillarScores(criteria).every((p) => p.earned === 20 && p.status === 'solide')).toBe(true);
  });

  it('est déterministe (même entrée → même sortie)', () => {
    const criteria = CRITERIA.map((c, i) => result(c.id, i % 3 === 0 ? 0 : Math.floor(c.points / 2)));
    expect(JSON.stringify(summarizeScore(criteria))).toBe(JSON.stringify(summarizeScore(criteria)));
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
