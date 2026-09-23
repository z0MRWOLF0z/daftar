import { randomInt } from "crypto";
import bcrypt from "bcryptjs";

// Alphabet sans caractères ambigus (pas de 0/O, 1/I/L).
const CHARSET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** Génère une clé d'accès lisible du type "PROF-XXXX-XXXX-XXXX" (~58 bits). */
export function generateAccessKey(): string {
  const groups = [4, 4, 4];
  const parts = groups.map((len) => {
    let s = "";
    for (let i = 0; i < len; i++) {
      // randomInt est crypto-safe et non biaisé (rejet automatique interne).
      s += CHARSET[randomInt(CHARSET.length)];
    }
    return s;
  });
  return `PROF-${parts.join("-")}`;
}

/** Normalise la saisie : insensible à la casse, tirets, accents, espaces. */
export function normalizeAccessKey(input: string): string {
  let cleaned = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (cleaned.startsWith("PROF")) cleaned = cleaned.slice(4);
  else {
    const i = cleaned.indexOf("PROF");
    if (i > 0) cleaned = cleaned.slice(i + 4);
  }
  return cleaned.replace(/[O]/g, "0").replace(/[IL]/g, "1");
}

/**
 * Reconstitue la clé au format canonique (PROF-XXXX-XXXX-XXXX) à partir de la
 * saisie libre, pour la comparer au hash bcrypt stocké à la création
 * (generateAccessKey produit exactement ce format). Les clés générées utilisent
 * un alphabet sans 0/1/I/L/O, donc aucune correction de ces caractères ne
 * s'applique et la clé reconstituée est bien celle hachée à la création.
 */
export function accessKeyToComparisonString(input: string): string {
  const body = normalizeAccessKey(input);
  return `PROF-${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8, 12)}`;
}

export async function hashSecret(value: string): Promise<string> {
  return bcrypt.hash(value, 10);
}

export async function verifySecret(value: string, hash: string): Promise<boolean> {
  return bcrypt.compare(value, hash);
}