# Daftar — Registre numérique du lycée

Système d'appel numérique pour les lycées tunisiens. Remplace la feuille d'appel papier par un appareil simple et fiable.

## Stack

- **Next.js 16 (App Router)** — rendu serveur, actions serveur
- **Supabase (Postgres)** — base de données
- **Tailwind CSS** — styles
- **Vitest** — tests unitaires

## Démarrage

```bash
npm install
npm run dev
```

Configuration : créez un `.env.local` à partir du modèle ci-dessous.

```
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
SESSION_SECRET=
SETUP_SECRET=
```

La base est initialisée par le script dans `supabase/migrations/20260923080000_init.sql` (à exécuter dans l'éditeur SQL de Supabase).

## Vérification

```bash
npx tsc          # aucun erreur
npx vitest run   # tests unitaires
npm run build    # build de production
```

Un script QA bout-en-bout (`e2e-qa.cjs`) couvre le parcours complet : configuration, création de l'année, emploi du temps, clés enseignants, appel et rapport.