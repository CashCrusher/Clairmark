import Link from 'next/link';

export interface LogoProps {
  /** « clairmark » en minuscules, Inter Display, approche serrée, trait corail sous « mark ». */
  tone?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  /** Lien vers l'accueil (omettre pour un logo décoratif). */
  href?: string;
}

export function Logo({ tone = 'light', size = 'md', href = '/' }: LogoProps) {
  const content = (
    <span className={`cm-logo cm-logo--${tone} cm-logo--${size}`}>
      <span aria-hidden="true">
        clair
        <span className="cm-logo__mark">
          mark
          <span className="cm-logo__trait" />
        </span>
      </span>
      <span className="cm-visually-hidden">clairmark</span>
    </span>
  );
  if (!href) return content;
  return (
    <Link href={href} aria-label="Clairmark — accueil" className="cm-logo-link">
      {content}
    </Link>
  );
}
