/** Types de contenu éditorial (pages publiques, aide, ressources, légal). */

export interface ContentLink {
  label: string;
  href: string;
}

export interface ContentSection {
  title: string;
  paragraphs?: string[];
  bullets?: string[];
  /** Liens utiles affichés à la suite du texte (documents légaux des prestataires). */
  links?: ContentLink[];
  /** Encadré de précision, affiché en évidence. */
  note?: string;
}

export interface Article {
  slug: string;
  title: string;
  /** Titre court pour les balises <title> et Open Graph (facultatif). */
  seoTitle?: string;
  excerpt: string;
  category: string;
  /** Date de dernière mise à jour, format AAAA-MM-JJ. */
  updated: string;
  readMinutes: number;
  intro: string;
  sections: ContentSection[];
  /** Encadré final (ex. avertissement, prochaine étape). */
  conclusion?: string;
}

export interface LegalDocument {
  slug: string;
  title: string;
  updated: string;
  intro: string;
  sections: ContentSection[];
}

export interface ChangelogEntry {
  date: string;
  version: string;
  title: string;
  items: string[];
}
