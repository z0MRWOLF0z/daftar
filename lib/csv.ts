// Analyse de listes de noms collées ou de CSV simples pour l'import des élèves.

export interface ParsedStudent {
  first_name: string;
  last_name: string;
  matricule: string | null;
}

function isSep(c: string): boolean {
  return c === "," || c === ";" || c === "\t" || c === "|";
}

/**
 * Formats acceptés (une ligne = un élève) :
 *  - « Nom, Prénom » ou « Nom;Prénom » ou « Nom\tPrénom »
 *  - « Matricule , Nom , Prénom » (3 colonnes)
 *  - « Prénom Nom » (dernier mot = nom de famille)
 */
export function parseStudentList(raw: string): ParsedStudent[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const out: ParsedStudent[] = [];
  for (const line of lines) {
    if (line.includes(",") || line.includes(";") || line.includes("\t") || line.includes("|")) {
      const parts = line.split(/[,;\t|]+/).map((s) => s.trim()).filter(Boolean);
      if (parts.length === 2) {
        out.push({ last_name: parts[0], first_name: parts[1], matricule: null });
        continue;
      }
      if (parts.length >= 3) {
        // [Matricule, Nom, Prénom] (ou [Nom, Prénom, Reste] ignoré)
        const [maybeMat, nom, prenom] = parts;
        if (/^\d+$/.test(maybeMat)) {
          out.push({ last_name: nom, first_name: prenom, matricule: maybeMat });
        } else {
          out.push({ last_name: maybeMat, first_name: prenom, matricule: null });
        }
        continue;
      }
      out.push({ last_name: parts[0], first_name: parts[0], matricule: null });
      continue;
    }

    const words = line.split(/\s+/);
    if (words.length === 1) {
      out.push({ last_name: words[0], first_name: words[0], matricule: null });
      continue;
    }
    const first = words.slice(0, -1).join(" ");
    const last = words[words.length - 1];
    out.push({ last_name: last, first_name: first, matricule: null });
  }
  return out;
}

export function capitalizeName(s: string): string {
  return s
    .toLowerCase()
    .replace(/(^|[\s-])(\p{L})/gu, (m, sep: string, ch: string) => sep + ch.toUpperCase());
}