import { describe, expect, it } from 'vitest';
import {
  CRITERIA,
  CRITERIA_BY_ID,
  GRID_DATE,
  GRID_DATE_FR,
  GRID_LABEL,
  GRID_V3,
  GRID_VERSION,
  MAX_SCORE,
  PILLARS,
  criteriaOfPillar,
} from '@/lib/clairmark/grid-v3';
import { CRITERIA as CRITERIA_V2, GRID_V2 } from '@/lib/clairmark/grid';
import { ALL_CRITERIA_BY_ID, gridForVersion } from '@/lib/clairmark/grid-registry';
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

describe('Grille v3 (en vigueur)', () => {
  it('est datée et versionnée', () => {
    expect(GRID_VERSION).toBe('v3');
    expect(GRID_DATE).toBe('2026-12-23');
    expect(GRID_DATE_FR).toBe('23.12.2026');
    expect(GRID_LABEL).toBe('Grille v3 · 23.12.2026');
    expect(GRID_V3.label).toBe(GRID_LABEL);
  });

  it('totalise exactement 100 points sur 6 piliers pondérés (22/24/22/14/16/2)', () => {
    expect(PILLARS).toHaveLength(6);
    expect(PILLARS.map((p) => p.points)).toEqual([22, 24, 22, 14, 16, 2]);
    for (const pillar of PILLARS) {
      const sum = criteriaOfPillar(pillar.id).reduce((s, c) => s + c.points, 0);
      expect(sum, pillar.id).toBe(pillar.points);
    }
    expect(CRITERIA.reduce((s, c) => s + c.points, 0)).toBe(MAX_SCORE);
  });

  it('attribue les points exacts de la grille v3 (26 critères)', () => {
    const expected: Record<string, number> = {
      'ed.identite-statut': 6,
      'ed.pays': 3,
      'ed.contact-reel': 4,
      'ed.mentions-legales': 4,
      'ed.coherence-promesse-offre': 5,
      'av.volume': 6,
      'av.nominatifs': 6,
      'av.preuves-riches': 4,
      'av.dates': 3,
      'av.source-tierce': 5,
      'qs.preuves-resultats': 6,
      'qs.note-moyenne': 4,
      'qs.etapes-service': 5,
      'qs.remboursement-annulation': 4,
      'qs.garanties': 3,
      'cp.politique-confidentialite': 3,
      'cp.cookies-page-bandeau': 3,
      'cp.finalites': 3,
      'cp.consentement-traceurs': 3,
      'cp.sous-traitants': 2,
      'sd.https-partout': 4,
      'sd.en-tetes-securite': 6,
      'sd.formulaires-https': 2,
      'sd.mentions-chiffrement-conformite': 4,
      'lay.lisibilite-mobile': 1,
      'lay.preuve-premier-ecran': 1,
    };
    expect(CRITERIA).toHaveLength(26);
    expect(CRITERIA).toHaveLength(Object.keys(expected).length);
    for (const [id, points] of Object.entries(expected)) {
      expect(CRITERIA_BY_ID.get(id)?.points, id).toBe(points);
    }
  });

  it('couvre les cinq dimensions de confiance et qualité demandées', () => {
    const ids = CRITERIA.map((c) => c.id);
    for (const prefix of ['ed.', 'av.', 'qs.', 'cp.', 'sd.', 'lay.']) {
      expect(ids.some((id) => id.startsWith(prefix)), prefix).toBe(true);
    }
    const labels = CRITERIA.map((c) => `${c.label} ${c.description}`).join(' ').toLowerCase();
    for (const word of ['statut', 'pays', 'contact', 'mentions légales', 'promesse', 'témoignages', 'nominatifs', 'photo', 'datés', 'source', 'résultats', 'note moyenne', 'étapes', 'remboursement', 'garanties', 'cookies', 'finalités', 'consentement', 'sous-traitants', 'hsts', 'csp', 'x-content-type-options', 'frame-ancestors', 'https', 'rgpd', 'chiffrement', 'hébergement']) {
      expect(labels, word).toContain(word);
    }
  });

  it('limite la mise en page à deux critères légers (2 points sur 100)', () => {
    const layout = CRITERIA.filter((c) => c.pillarId === 'mise-en-page');
    expect(layout).toHaveLength(2);
    expect(layout.map((c) => c.id)).toEqual(['lay.lisibilite-mobile', 'lay.preuve-premier-ecran']);
    expect(layout.reduce((s, c) => s + c.points, 0)).toBe(2);
    const other = CRITERIA.filter((c) => c.pillarId !== 'mise-en-page').reduce((s, c) => s + c.points, 0);
    expect(other).toBe(98);
  });

  it('a des identifiants uniques, jamais réutilisés de la v2, et des champs complets', () => {
    const ids = CRITERIA.map((c) => c.id);
    const v2Ids = new Set(CRITERIA_V2.map((c) => c.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(v2Ids.has(id), id).toBe(false);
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
});

describe('Grille v2 conservée en historique', () => {
  it('reste intacte : 5 piliers, 21 critères, 100 points, plancher documenté', () => {
    expect(GRID_V2.version).toBe('v2');
    expect(GRID_V2.label).toBe('Grille v2 · 23.12.2026');
    expect(GRID_V2.pillars).toHaveLength(5);
    expect(GRID_V2.pillars.map((p) => p.points)).toEqual([29, 26, 15, 16, 14]);
    expect(GRID_V2.criteria).toHaveLength(21);
    expect(GRID_V2.criteria.reduce((s, c) => s + c.points, 0)).toBe(100);
    expect(GRID_V2.criteria.some((c) => c.id === 'pr.temoignages-nominatifs')).toBe(true);
    expect(GRID_V2.criteria.some((c) => c.id === 'pv.lisibilite-mobile' && c.points === 13)).toBe(true);
  });

  it('sert à relire les audits v2 sans les mélanger à la v3', () => {
    expect(gridForVersion('v2').label).toBe('Grille v2 · 23.12.2026');
    expect(gridForVersion('v3').label).toBe('Grille v3 · 23.12.2026');
    expect(gridForVersion(undefined).label).toBe('Grille v2 · 23.12.2026');
    expect(ALL_CRITERIA_BY_ID.get('pr.temoignages-nominatifs')?.points).toBe(14);
    expect(ALL_CRITERIA_BY_ID.get('av.nominatifs')?.points).toBe(6);
    expect(ALL_CRITERIA_BY_ID.size).toBe(21 + 26);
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
  it('calcule le global, les 6 sous-scores pondérés et les freins avec impact et action', () => {
    const criteria = CRITERIA.map((c) => result(c.id, c.id === 'qs.preuves-resultats' ? 0 : c.points));
    const summary = summarizeScore(criteria);
    expect(summary.score).toBe(94);
    expect(summary.band.label).toBe('Solide');
    expect(summary.gridVersion).toBe('v3');
    expect(summary.subscores).toHaveLength(6);
    expect(summary.subscores.find((s) => s.pillarId === 'qualite-service')).toMatchObject({ earned: 16, max: 22, recoverable: 6 });
    expect(summary.topBrakes).toHaveLength(1);
    expect(summary.topBrakes[0].criterionId).toBe('qs.preuves-resultats');
    expect(summary.topBrakes[0].gain).toBe(6);
    expect(summary.topBrakes[0].loss).toBe(-6);
    expect(summary.topBrakes[0].action).toContain('+6 points');
    expect(summary.recoverable).toBe(6);
  });

  it('trie les freins par rapport gain / effort puis par gain', () => {
    const criteria = CRITERIA.map((c) => result(c.id, 0));
    const brakes = topBrakes(criteria, 3);
    expect(brakes).toHaveLength(3);
    // ed.identite-statut et av.nominatifs : 6 points / effort faible = 6 ; ed.contact-reel : 4 / 1 = 4.
    expect(brakes.map((b) => b.criterionId)).toEqual([
      'ed.identite-statut',
      'av.nominatifs',
      'ed.contact-reel',
    ]);
    expect(brakes.map((b) => b.gain)).toEqual([6, 6, 4]);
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
    const withNV = criteria.map((c) =>
      c.criterionId === 'cp.consentement-traceurs' ? result(c.criterionId, 0, 'non_verifiable') : c,
    );
    const expectedNV = withNV.reduce((sum, c) => sum + (c.state === 'non_verifiable' ? 0 : c.max - c.earned), 0);
    expect(recoverableTotal(withNV)).toBe(expectedNV);
  });

  it('un critère non vérifiable vaut 0 point expliqué et ne gonfle pas le potentiel ni les freins', () => {
    const criteria = CRITERIA.map((c) =>
      c.id === 'cp.consentement-traceurs' ? result(c.id, 0, 'non_verifiable') : result(c.id, c.points),
    );
    const summary = summarizeScore(criteria);
    expect(summary.recoverable).toBe(0);
    expect(summary.topBrakes).toHaveLength(0);
    expect(summary.subscores.find((s) => s.pillarId === 'cookies-vie-privee')).toMatchObject({ earned: 11, max: 14, recoverable: 3 });
    expect(topBrakes(criteria).map((b) => b.criterionId)).not.toContain('cp.consentement-traceurs');
  });

  it('n’applique aucun plancher de crédibilité : un seul critère complet ne gonfle pas le score', () => {
    const criteria = CRITERIA.map((c) => result(c.id, c.id === 'av.nominatifs' ? c.points : 0));
    expect(criteria.reduce((s, c) => s + c.earned, 0)).toBe(6);
    const summary = summarizeScore(criteria);
    expect(summary.score).toBe(6);
    expect(summary.band.label).toBe('Critique');
  });

  it('un site vide reste sous 40', () => {
    const criteria = CRITERIA.map((c) => result(c.id, c.id === 'ed.pays' ? 3 : 0));
    const summary = summarizeScore(criteria);
    expect(summary.score).toBe(3);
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
    const later = new Date(new Date(auditedAt).getTime() + (BADGE_REFRESH_DAYS + 1) * 86_400_000);
    expect(badgeText({ score: 70, auditedAt, now: later }).stale).toBe(true);
    expect(formatAuditDate(refreshDate(auditedAt))).toBe('22.03.2027');
  });
});
