import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { getReportAccess, isPaidPlan, widgetModeForPlan } from '@/lib/clairmark/report-access';

const read = (file: string) => fs.readFileSync(path.resolve(file), 'utf8');

describe('Parcours de conversion — verrous par profil', () => {
  it('visiteur non connecté : score seul, pas de description, pas de conseils, widget flouté', () => {
    const access = getReportAccess({ authenticated: false, ownerOrgId: 'org_1' });
    expect(access.showDescription).toBe(false);
    expect(access.showAdvice).toBe(false);
    expect(access.widgetMode).toBe('locked');
    const auditPage = read('src/app/audit/[id]/page.tsx');
    expect(auditPage).toContain('score-description-locked');
    expect(auditPage).toContain('widget-locked');
    expect(auditPage).toContain('!access.authenticated');
  });

  it('compte gratuit : description oui, conseils non, widget statique', () => {
    const access = getReportAccess({ authenticated: true, viewerPlan: 'gratuit', viewerOrgId: 'org_1', ownerOrgId: 'org_1' });
    expect(access.showDescription).toBe(true);
    expect(access.showAdvice).toBe(false);
    expect(access.widgetMode).toBe('static');
    expect(widgetModeForPlan('gratuit')).toBe('static');
    expect(isPaidPlan('gratuit')).toBe(false);
  });

  it('compte Pro/Agence propriétaire : description, conseils et widget auto-actualisé', () => {
    for (const plan of ['pro', 'agence'] as const) {
      const access = getReportAccess({ authenticated: true, viewerPlan: plan, viewerOrgId: 'org_1', ownerOrgId: 'org_1' });
      expect(access.showDescription).toBe(true);
      expect(access.showAdvice).toBe(true);
      expect(access.widgetMode).toBe('auto');
      expect(widgetModeForPlan(plan)).toBe('auto');
    }
    const other = getReportAccess({ authenticated: true, viewerPlan: 'pro', viewerOrgId: 'org_2', ownerOrgId: 'org_1' });
    expect(other.showAdvice).toBe(false);
  });

  it('la page de rapport privé sépare description, plan payant, widget statique/auto et actions', () => {
    const page = read('src/app/app/sites/[id]/page.tsx');
    expect(page).toContain('private-report-description');
    expect(page).toContain('data-testid="plan-upgrade-card"');
    expect(page).toContain('data-testid="widget-code-static"');
    expect(page).toContain('data-testid="widget-code-auto"');
    expect(page).toContain('data-testid="linkedin-certification"');
    expect(page).toContain('data-testid="download-png"');
    expect(page).not.toContain('downloads.svg');
    expect(page).not.toContain('Télécharger le SVG');
    expect(page).not.toContain('CopyLinkedInButton');
  });
});

describe('Page de rapport publique — lecture seule', () => {
  it('aucune action ni conseil, un seul appel à auditer son site', () => {
    const page = read('src/app/rapport/[id]/page.tsx');
    for (const forbidden of ['ReportShare', 'ReportView', 'AdvicePlan', 'BrakeCard', 'ScoreBadge', '/certificat', 'Certificat de preuve', 'download', 'downloads.', 'linkedin', 'share-copy', 'Copier le lien', 'Télécharger', 'Partager']) {
      expect(page).not.toContain(forbidden);
    }
    expect(page).toContain('data-testid="audit-my-site"');
    expect(page).toContain('Auditer mon site');
  });
});

describe('Sélecteur de langue — footer et paramètres du compte seulement', () => {
  it('aucune navbar, barre d’espace, navigation admin ni layout d’auth', () => {
    for (const file of ['src/components/AppNav.tsx', 'src/components/AdminNav.tsx', 'src/app/(auth)/layout.tsx']) {
      expect(read(file)).not.toContain('LocaleSwitcher');
    }
    const allowed = ['src/components/LocaleSwitcher.tsx', 'src/components/SiteHeader.tsx', 'src/components/landing/LandingFooter.tsx', 'src/app/app/compte/page.tsx'];
    expect(read('src/components/SiteHeader.tsx')).toContain('SiteFooter');
    expect(read('src/app/app/compte/page.tsx')).toContain('data-testid="account-language"');
    expect(read('src/components/landing/LandingFooter.tsx')).toContain('<LocaleSwitcher');
    expect(read('src/app/app/compte/page.tsx')).toContain('<LocaleSwitcher');
    expect(allowed.length).toBe(4);
  });
});
