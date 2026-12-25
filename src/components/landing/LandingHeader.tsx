'use client';


import { useT } from '@/i18n/client';
import { useCallback, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { Logo } from '../Logo';
import { track } from '@/lib/clairmark/track';
import { focusHeroUrl } from './focus-url';
import { splitLocalePath } from '@/i18n/config';

const SECTIONS = [
  { id: 'rapport', label: 'Le rapport' },
  { id: 'methode', label: 'Méthode' },
] as const;

/**
 * Barre de navigation de la landing : collante, blanche, filet après 8 px de
 * défilement, section active soulignée en corail. Mobile : logo, bouton et menu
 * accessible (Échap ferme). Un bouton fixe apparaît en mobile quand aucun champ
 * d'URL n'est à l'écran.
 * Sur la landing, « Tarifs » mène à la page publique /tarifs (vue landing) ;
 * sur /tarifs, les ancres renvoient vers les sections de l'accueil.
 */
export function LandingHeader() {
  const t = useT();
  const barePath = splitLocalePath(usePathname() || '/').path;
  const onLanding = barePath === '/';
  const onPricing = barePath === '/tarifs';
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [showMobileCta, setShowMobileCta] = useState(false);
  const pricingHref = onPricing ? '/tarifs' : '/tarifs?vue=landing';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Section active : soulignement corail dans la navigation (landing uniquement).
  useEffect(() => {
    if (!onLanding) {
      setActive(null);
      return;
    }
    const targets = SECTIONS.map((section) => document.getElementById(section.id)).filter(
      (element): element is HTMLElement => Boolean(element),
    );
    if (!targets.length || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(entry.target.id);
        }
      },
      { rootMargin: '-45% 0px -50% 0px', threshold: 0 },
    );
    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, [onLanding]);

  // Bouton mobile fixe : visible seulement quand aucun champ d'URL n'est à l'écran.
  useEffect(() => {
    const inputs = Array.from(document.querySelectorAll<HTMLElement>('.js-lp-url'));
    if (!inputs.length || typeof IntersectionObserver === 'undefined') {
      setShowMobileCta(false);
      return;
    }
    const visible = new Map<Element, boolean>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) visible.set(entry.target, entry.isIntersecting);
        setShowMobileCta(!Array.from(visible.values()).some(Boolean));
      },
      { threshold: 0.15 },
    );
    inputs.forEach((input) => observer.observe(input));
    return () => observer.disconnect();
  }, [barePath]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const goToAudit = useCallback((event: React.MouseEvent<HTMLAnchorElement>) => {
    if (!onLanding) return;
    event.preventDefault();
    setOpen(false);
    track('clic_principal', { emplacement: 'navigation' });
    focusHeroUrl();
  }, [onLanding]);

  const closeMenu = useCallback(() => setOpen(false), []);

  const sectionHref = (id: string) => (onLanding ? `#${id}` : `/#${id}`);

  return (
    <>
      <header className={`lp-header${scrolled ? ' is-scrolled' : ''}`}>
        <div className="lp-wrap lp-header__inner">
          <Logo href="/" size="md" />

          <nav className="lp-header__nav" aria-label={t("Navigation principale")}>
            {SECTIONS.map((section) => (
              <a
                key={section.id}
                href={sectionHref(section.id)}
                className={active === section.id ? 'is-active' : undefined}
                aria-current={active === section.id ? 'location' : undefined}
              >
                {t(section.label)}
              </a>
            ))}
            <Link
              href={pricingHref}
              className={onPricing ? 'is-active' : undefined}
              aria-current={onPricing ? 'page' : undefined}
            >
              {t("Tarifs")}{' '}
            </Link>
          </nav>

          <div className="lp-header__actions">
            <Link href="/connexion" className="lp-header__link">
              {t("Connexion")}{' '}</Link>
            {onLanding ? (
              <a href="#audit" className="lp-btn lp-btn--primary lp-btn--sm lp-header__cta" onClick={goToAudit}>
                {t("Tester mon site")}{' '}</a>
            ) : (
              <Link href="/audit" className="lp-btn lp-btn--primary lp-btn--sm lp-header__cta">
                {t("Tester mon site")}{' '}</Link>
            )}
            <button
              type="button"
              className="cm-nav-toggle lp-navtoggle"
              aria-expanded={open}
              aria-controls="menu-mobile"
              aria-label={open ? t("Fermer le menu") : t("Ouvrir le menu")}
              onClick={() => setOpen((value) => !value)}
            >
              <span className={`lp-navtoggle__bars${open ? ' is-open' : ''}`} aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
              <span className="lp-navtoggle__label">{t("Menu")}</span>
            </button>
          </div>
        </div>

        {open ? (
          <div id="menu-mobile" className="lp-mobile-panel">
            <div className="lp-wrap">
              <nav className="lp-mobile-nav" aria-label={t("Navigation mobile")}>
                {SECTIONS.map((section) => (
                  <a
                    key={section.id}
                    href={sectionHref(section.id)}
                    className={active === section.id ? 'is-active' : undefined}
                    aria-current={active === section.id ? 'location' : undefined}
                    onClick={closeMenu}
                  >
                    {t(section.label)}
                  </a>
                ))}
                <Link
                  href={pricingHref}
                  className={onPricing ? 'is-active' : undefined}
                  aria-current={onPricing ? 'page' : undefined}
                  onClick={closeMenu}
                >
                  {t("Tarifs")}{' '}
                </Link>
                <Link href="/connexion" onClick={closeMenu}>
                  {t("Connexion")}{' '}</Link>
                {onLanding ? (
                  <a href="#audit" className="lp-btn lp-btn--primary lp-btn--block lp-mobile-nav__cta" onClick={goToAudit}>
                    {t("Tester mon site")}{' '}</a>
                ) : (
                  <Link href="/audit" className="lp-btn lp-btn--primary lp-btn--block lp-mobile-nav__cta" onClick={closeMenu}>
                    {t("Tester mon site")}{' '}</Link>
                )}
              </nav>
            </div>
          </div>
        ) : null}
      </header>

      {showMobileCta && !open && onLanding ? (
        <div className="lp-mobilecta">
          <a href="#audit" className="lp-btn lp-btn--primary lp-btn--block" onClick={goToAudit}>
            {t("Obtenir mon score gratuit")}{' '}<span className="lp-btn__arrow" aria-hidden="true">
              {t("→")}
            </span>
          </a>
        </div>
      ) : null}

      {showMobileCta && !open && !onLanding ? (
        <div className="lp-mobilecta">
          <Link href="/audit" className="lp-btn lp-btn--primary lp-btn--block">
            {t("Obtenir mon score gratuit")}{' '}<span className="lp-btn__arrow" aria-hidden="true">
              {t("→")}
            </span>
          </Link>
        </div>
      ) : null}
    </>
  );
}
