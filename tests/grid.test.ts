import { describe, expect, it } from 'vitest';
import {
  CRITERIA,
  CRITERIA_BY_ID,
  GRID_DATE,
  GRID_DATE_FR,
  GRID_LABEL,
  GRID_V4,
  MAX_SCORE,
  PILLARS,
  SITE_TYPES,
  SITE_TYPE_PROFILES,
  criteriaOfPillar,
  profileFor,
} from '@/lib/clairmark/grid-v4';
import { GRID_V2 } from '@/lib/clairmark/grid';
import { GRID_V3 } from '@/lib/clairmark/grid-v3';
import { ALL_CRITERIA_BY_ID, ACTIVE_GRID, gridForVersion } from '@/lib/clairmark/grid-registry';
import {
  BADGE_REFRESH_DAYS,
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

describe('Grille v4 (en vigueur)', () => {
  it('est datée et versionnée', () => {
    expect(GRID_V4.version).toBe('v4');
    expect(GRID_DATE).toBe('2026-12-24');
    expect(GRID_DATE_FR).toBe('24.12.2026');
    expect(GRID_LABEL).toBe('Grille v4 · 24.12.2026');
    expect(GRID_V4.label).toBe(GRID_LABEL);
    expect(ACTIVE_GRID.version).toBe('v4');
  });

  it('totalise exactement 100 points sur 7 piliers pondérés (18/26/14/10/9/11/12)', () => {
    expect(PILLARS).toHaveLength(7);
    expect(PILLARS.map((p) => p.id)).toEqual([
      'clarte-offre',
      'preuve-sociale',
      'credibilite-editeur',
      'transparence-confiance',
      'cookies-vie-privee',
      'securite-donnees',
      'experience-service',
    ]);
    expect(PILLARS.map((p) => p.points)).toEqual([18, 26, 14, 10, 9, 11, 12]);
    for (const pillar of PILLARS) {
      const sum = criteriaOfPillar(pillar.id).reduce((s, c) => s + c.points, 0);
      expect(sum, pillar.id).toBe(pillar.points);
    }
    expect(CRITERIA.reduce((s, c) => s + c.points, 0)).toBe(MAX_SCORE);
  });

  it('attribue les points exacts de la grille v4 (23 critères)', () => {
    const expected: Record<string, number> = {
      'cl.promesse': 7,
      'cl.tarifs': 6,
      'cl.essai-engagement': 5,
      'ps.avis-tierce': 8,
      'ps.note-volume': 6,
      'ps.temoignages': 7,
      'ps.resultats-logos': 5,
      'ed.identite': 5,
      'ed.contact': 4,
      'ed.presence': 5,
      'tr.confidentialite': 4,
      'tr.conditions': 3,
      'tr.provenance': 3,
      'cp.cookies': 4,
      'cp.consentement-traceurs': 3,
      'cp.sous-traitants': 2,
      'sd.https': 3,
      'sd.en-tetes': 3,
      'sd.donnees': 5,
      'ex.lisibilite': 4,
      'ex.parcours': 3,
      'ex.premier-ecran': 3,
      'ex.liens': 2,
    };
    expect(CRITERIA).toHaveLength(23);
    expect(CRITERIA).toHaveLength(Object.keys(expected).length);
    for (const [id, points] of Object.entries(expected)) {
      expect(CRITERIA_BY_ID.get(id)?.points, id).toBe(points);
    }
  });

  it('ne garde aucun critère trivial de la v3 (pays, étapes numérotées, garanties, page cookies obligatoire)', () => {
    const ids = CRITERIA.map((c) => c.id);
    for (const removed of [
      'ed.pays',
      'ed.mentions-legales',
      'qs.etapes-service',
      'qs.garanties',
      'qs.remboursement-annulation',
      'av.dates',
      'lay.lisibilite-mobile',
    ]) {
      expect(ids).not.toContain(removed);
    }
    const labels = CRITERIA.map((c) => `${c.label} ${c.description}`).join(' ').toLowerCase();
    for (const word of ['promesse', 'tarifs', 'essai', 'avis', 'témoignages', 'logos', 'éditeur', 'confidentialité', 'cookies', 'https', 'hsts', 'lisibilité', 'parcours']) {
      expect(labels, word).toContain(word);
    }
  });

  it('limite cookies et sécurité à un poids juste (9 et 11 points sur 100)', () => {
    expect(criteriaOfPillar('cookies-vie-privee').reduce((s, c) => s + c.points, 0)).toBe(9);
    expect(criteriaOfPillar('securite-donnees').reduce((s, c) => s + c.points, 0)).toBe(11);
    expect(criteriaOfPillar('preuve-sociale').reduce((s, c) => s + c.points, 0)).toBe(26);
  });

  it('a des identifiants uniques et des champs complets', () => {
    const ids = CRITERIA.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ['cl.promesse', 'ps.avis-tierce', 'ps.temoignages', 'tr.provenance', 'ex.lisibilite']) {
      expect(GRID_V3.criteria.some((c) => c.id === id), id).toBe(false);
    }
    for (const c of CRITERIA) {
      expect(c.label.length).toBeGreaterThan(3);
      expect(c.description.length).toBeGreaterThan(20);
      expect(c.description.toLowerCase()).toMatch(/mesure/);
      expect(c.fixExample.length).toBeGreaterThan(20);
      expect(c.expectedEvidence.length).toBeGreaterThan(10);
      expect(['faible', 'moyen', 'eleve']).toContain(c.effort);
      expect(c.points).toBeGreaterThan(0);
    }
  });

  it('adapte les poids par type de site sans changer la base SaaS', () => {
    expect(SITE_TYPES).toEqual(['saas', 'ecommerce', 'agence', 'local', 'generic']);
    for (const t of ['saas', 'generic'] as const) {
      for (const p of PILLARS) expect(SITE_TYPE_PROFILES[t].weights[p.id], `${t}/${p.id}`).toBe(1);
    }
    expect(SITE_TYPE_PROFILES.ecommerce.weights['transparence-confiance']).toBeGreaterThan(1);
    expect(SITE_TYPE_PROFILES.agence.weights['preuve-sociale']).toBeGreaterThan(1);
    expect(SITE_TYPE_PROFILES.local.weights['securite-donnees']).toBeLessThan(1);
    expect(profileFor(undefined).id).toBe('generic');
    expect(profileFor('saas').id).toBe('saas');
  });
});

describe('Grilles v2 et v3 conservées en historique', () => {
  it('la v2 reste intacte : 5 piliers, 21 critères, 100 points', () => {
    expect(GRID_V2.pillars).toHaveLength(5);
    expect(GRID_V2.criteria).toHaveLength(21);
    expect(GRID_V2.criteria.reduce((s, c) => s + c.points, 0)).toBe(100);
  });

  it('la v3 reste intacte : 6 piliers, 26 critères, 100 points', () => {
    expect(GRID_V3.pillars).toHaveLength(6);
    expect(GRID_V3.pillars.map((p) => p.points)).toEqual([22, 24, 22, 14, 16, 2]);
    expect(GRID_V3.criteria).toHaveLength(26);
    expect(GRID_V3.criteria.reduce((s, c) => s + c.points, 0)).toBe(100);
    expect(GRID_V3.date).toBe('2026-12-23');
  });

  it('sert à relire les audits v2 et v3 sans les mélanger à la v4', () => {
    expect(gridForVersion('v2').label).toBe('Grille v2 · 23.12.2026');
    expect(gridForVersion('v3').label).toBe('Grille v3 · 23.12.2026');
    expect(gridForVersion('v4').label).toBe('Grille v4 · 24.12.2026');
    // Sans version (audit historique v2), on garde la grille v2 ; l’active reste la v4.
    expect(gridForVersion(undefined).label).toBe('Grille v2 · 23.12.2026');
    expect(ACTIVE_GRID.label).toBe(GRID_LABEL);
    expect(ALL_CRITERIA_BY_ID.get('pr.temoignages-nominatifs')?.points).toBe(14);
    expect(ALL_CRITERIA_BY_ID.get('av.nominatifs')?.points).toBe(6);
    expect(ALL_CRITERIA_BY_ID.get('ps.avis-tierce')?.points).toBe(8);
    // 3 identifiants sont communs à la v2 et à la v3 (même clé, même poids) : 70 − 3 = 67.
    expect(ALL_CRITERIA_BY_ID.size).toBe(21 + 26 + 23 - 3);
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

describe('Calcul du score v4', () => {
  it('calcule le global, les 7 sous-scores et les freins avec impact et action', () => {
    const criteria = CRITERIA.map((c) => result(c.id, c.id === 'ps.avis-tierce' ? 0 : c.points));
    const summary = summarizeScore(criteria, 'saas');
    expect(summary.score).toBe(92);
    expect(summary.band.label).toBe('Solide');
    expect(summary.gridVersion).toBe('v4');
    expect(summary.siteType).toBe('saas');
    expect(summary.subscores).toHaveLength(7);
    expect(summary.subscores.find((s) => s.pillarId === 'preuve-sociale')).toMatchObject({ earned: 18, max: 26, recoverable: 8 });
    expect(summary.topBrakes).toHaveLength(1);
    expect(summary.topBrakes[0]).toMatchObject({ criterionId: 'ps.avis-tierce', gain: 8, loss: -8 });
    expect(summary.topBrakes[0].action).toContain('+8 points');
    expect(summary.recoverable).toBe(8);
  });

  it('sort les critères non mesurés du dénominateur au lieu de les compter zéro', () => {
    const criteria = CRITERIA.map((c) =>
      c.id === 'cp.consentement-traceurs'
        ? result(c.id, 0, 'non_verifiable')
        : c.id === 'ex.lisibilite'
          ? result(c.id, 0, 'non_verifiable')
          : result(c.id, c.points),
    );
    const summary = summarizeScore(criteria);
    expect(summary.score).toBe(100);
    expect(summary.weighted).toEqual({ earned: 93, max: 93 });
    expect(summary.subscores.find((s) => s.pillarId === 'cookies-vie-privee')).toMatchObject({ earned: 6, max: 6, recoverable: 0 });
    expect(summary.subscores.find((s) => s.pillarId === 'experience-service')).toMatchObject({ earned: 8, max: 8 });
    expect(summary.recoverable).toBe(0);
    expect(summary.topBrakes).toHaveLength(0);
    expect(topBrakes(criteria).map((b) => b.criterionId)).not.toContain('cp.consentement-traceurs');
  });

  it('applique les poids du type de site puis normalise sur 100', () => {
    const criteria = CRITERIA.map((c) => result(c.id, c.id === 'cl.promesse' ? 0 : c.points));
    const generic = summarizeScore(criteria, 'generic');
    const ecommerce = summarizeScore(criteria, 'ecommerce');
    const agence = summarizeScore(criteria, 'agence');
    expect(generic.score).toBe(93);
    // E-commerce : clarte-offre pèse 0.9 ; total pondéré 101.4, manque 6.3 → 93.8 → 94.
    expect(ecommerce.score).toBe(94);
    expect(ecommerce.weighted).toEqual({ earned: 95.1, max: 101.4 });
    // Agence : total pondéré 98.8, manque 7 × 0.9 = 6.3 → 93.6 → 94.
    expect(agence.weighted).toEqual({ earned: 92.5, max: 98.8 });
    expect(agence.score).toBe(94);
  });

  it('un critère absent de la preuve sociale coûte plus cher à une agence qu’à un site local', () => {
    const criteria = CRITERIA.map((c) => result(c.id, c.id === 'ps.avis-tierce' ? 0 : c.points));
    const agence = summarizeScore(criteria, 'agence');
    const local = summarizeScore(criteria, 'local');
    // 8 points manquants : 8 × 1.3 = 10.4 pondérés pour une agence, 8 × 1.2 = 9.6 pour un site local.
    expect(agence.weighted.max - agence.weighted.earned).toBeCloseTo(10.4, 5);
    expect(local.weighted.max - local.weighted.earned).toBeCloseTo(9.6, 5);
  });

  it('trie les freins par rapport gain / effort puis par gain', () => {
    const criteria = CRITERIA.map((c) => result(c.id, 0));
    const brakes = topBrakes(criteria, 3);
    expect(brakes).toHaveLength(3);
    expect(brakes.map((b) => b.criterionId)).toEqual(['ps.avis-tierce', 'cl.promesse', 'ps.temoignages']);
    expect(brakes.map((b) => b.gain)).toEqual([8, 7, 7]);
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
  });

  it('aucun plancher de crédibilité : un seul critère complet ne gonfle pas le score', () => {
    const criteria = CRITERIA.map((c) => result(c.id, c.id === 'ps.temoignages' ? c.points : 0));
    const summary = summarizeScore(criteria);
    expect(criteria.reduce((s, c) => s + c.earned, 0)).toBe(7);
    expect(summary.score).toBe(7);
    expect(summary.band.label).toBe('Critique');
  });

  it('un site vide reste sous 40', () => {
    const criteria = CRITERIA.map((c) => result(c.id, c.id === 'sd.https' ? 3 : 0));
    expect(summarizeScore(criteria).score).toBe(3);
    expect(summarizeScore(criteria).band.label).toBe('Critique');
  });

  it('un SaaS soigné (tout mesuré, deux faux pas mineurs) reste au-dessus de 75', () => {
    const criteria = CRITERIA.map((c) =>
      c.id === 'cp.consentement-traceurs'
        ? result(c.id, 0)
        : c.id === 'ex.liens'
          ? result(c.id, 1)
          : result(c.id, c.points),
    );
    const summary = summarizeScore(criteria, 'saas');
    expect(summary.score).toBeGreaterThanOrEqual(75);
    expect(summary.band.label).toBe('Solide');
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
    const later = new Date(new Date(auditedAt).getTime() + (BADGE_REFRESH_DAYS + 1) * 86_400_000);
    expect(badgeText({ score: 70, auditedAt, now: later }).stale).toBe(true);
    expect(formatAuditDate(refreshDate(auditedAt))).toBe('22.03.2027');
  });
});
