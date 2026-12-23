/**
 * Validation JSON légère, sans dépendance externe.
 * Sous-ensemble de JSON Schema suffisant pour le schéma de l'analyse IA.
 */

export interface JsonSchema {
  type: 'object' | 'array' | 'string' | 'number' | 'integer' | 'boolean';
  properties?: Record<string, JsonSchema>;
  required?: string[];
  additionalProperties?: boolean;
  items?: JsonSchema;
  enum?: unknown[];
  minItems?: number;
  maxItems?: number;
  minLength?: number;
  maxLength?: number;
}

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export interface SchemaValidation {
  ok: boolean;
  errors: string[];
}

export function validateJsonSchema(value: unknown, schema: JsonSchema, path = '$'): SchemaValidation {
  const errors: string[] = [];
  const walk = (val: unknown, sch: JsonSchema, at: string): void => {
    if (sch.enum && !sch.enum.some((entry) => entry === val)) {
      errors.push(`${at} : valeur hors liste autorisée`);
      return;
    }
    if (sch.type === 'object') {
      if (val === null || typeof val !== 'object' || Array.isArray(val)) {
        errors.push(`${at} : objet attendu`);
        return;
      }
      const obj = val as Record<string, unknown>;
      for (const key of sch.required ?? []) {
        if (!(key in obj)) errors.push(`${at}.${key} : champ obligatoire manquant`);
      }
      for (const [key, child] of Object.entries(obj)) {
        const sub = sch.properties?.[key];
        if (!sub) {
          if (sch.additionalProperties === false) errors.push(`${at}.${key} : champ non autorisé`);
          continue;
        }
        walk(child, sub, `${at}.${key}`);
      }
      return;
    }
    if (sch.type === 'array') {
      if (!Array.isArray(val)) {
        errors.push(`${at} : tableau attendu`);
        return;
      }
      if (sch.minItems !== undefined && val.length < sch.minItems) errors.push(`${at} : au moins ${sch.minItems} élément(s)`);
      if (sch.maxItems !== undefined && val.length > sch.maxItems) errors.push(`${at} : au plus ${sch.maxItems} élément(s)`);
      if (sch.items) val.forEach((entry, index) => walk(entry, sch.items!, `${at}[${index}]`));
      return;
    }
    if (sch.type === 'string') {
      if (typeof val !== 'string') {
        errors.push(`${at} : chaîne attendue`);
        return;
      }
      const trimmed = val.trim();
      if (sch.minLength !== undefined && trimmed.length < sch.minLength) errors.push(`${at} : texte trop court (${sch.minLength} caractères minimum)`);
      if (sch.maxLength !== undefined && val.length > sch.maxLength) errors.push(`${at} : texte trop long (${sch.maxLength} caractères maximum)`);
      return;
    }
    if (sch.type === 'number' || sch.type === 'integer') {
      if (typeof val !== 'number' || !Number.isFinite(val)) {
        errors.push(`${at} : nombre attendu`);
        return;
      }
      if (sch.type === 'integer' && !Number.isInteger(val)) errors.push(`${at} : entier attendu`);
      return;
    }
    if (sch.type === 'boolean' && typeof val !== 'boolean') errors.push(`${at} : booléen attendu`);
  };
  walk(value, schema, path);
  return { ok: errors.length === 0, errors };
}

/** Extrait un objet JSON d'une réponse modèle (texte, bloc ```json, préambule éventuel). */
export function extractJsonObject(raw: string): Record<string, unknown> | null {
  if (typeof raw !== 'string') return null;
  let text = raw.replace(/^\uFEFF/, '').trim();
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) text = fenced[1].trim();
  const tryParse = (candidate: string): Record<string, unknown> | null => {
    try {
      const parsed = JSON.parse(candidate) as unknown;
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  };
  const direct = tryParse(text);
  if (direct) return direct;
  const first = text.indexOf('{');
  const last = text.lastIndexOf('}');
  if (first >= 0 && last > first) {
    const sliced = tryParse(text.slice(first, last + 1));
    if (sliced) return sliced;
  }
  return null;
}
