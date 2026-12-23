/**
 * Balise JSON-LD (données structurées). Rendu côté serveur, lisible sans JavaScript.
 * Le contenu est échappé pour ne jamais fermer la balise script par accident.
 */
export function JsonLd({ data }: { data: Record<string, unknown> | Record<string, unknown>[] }) {
  const payload = JSON.stringify(data).replace(/</g, '\\u003c');
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: payload }} />;
}
