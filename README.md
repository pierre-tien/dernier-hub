# Opportunity Hub

Plateforme francophone de mise en relation et d'alertes personnalisées pour les étudiants, jeunes diplômés et professionnels (bourses d'études, emplois, stages, hackathons, subventions et formations).

## Fonctionnalités principales

- **Motion Design d'ouverture** : animation automatique du logo vectoriel et du slogan à chaque ouverture du site.
- **Inscription & Onboarding guidé en 7 étapes** : profil académique/professionnel (avec sélecteur de domaine d'études et option *Autres*), choix des canaux, catégories, domaines, zones géographiques, horaires et critères de pertinence.
- **Vérification OTP silencieuse (WhatsApp & E-mail)** : l'utilisateur saisit ses coordonnées et valide son choix avant d'être informé de l'envoi du code à 6 chiffres.
- **Tableau de bord Membre Pro** : flux d'opportunités avec score de compatibilité, suivi/sauvegarde de candidatures, simulateur d'alerte WhatsApp et édition du profil.
- **Console d'Administration (`/admin_pierre`)** : accès réservé à l'administrateur principal avec contrôle complet du design (couleurs pures, polices, motion design, images), gestion des catégories, publication d'opportunités, interrupteurs de fonctionnalités et configuration WhatsApp Cloud API / Resend.

## Architecture du workspace

- `artifacts/opportunity-hub` : Frontend React 19 + Vite + Tailwind CSS v4 + Framer Motion.
- `artifacts/api-server` : Serveur Express 5 (endpoints `/api/otp/send`, `/api/otp/verify`, `/api/admin/*`).
- `artifacts/opportunity-hub/supabase/migrations` : Schéma PostgreSQL, fonctions RPC et politiques RLS Supabase.
- `lib/*` : Contrats OpenAPI, schémas Zod et client React Query générés.

## Démarrage local

```bash
pnpm install
pnpm run typecheck
pnpm --filter @workspace/api-server run build
node artifacts/api-server/dist/index.mjs
pnpm --filter @workspace/opportunity-hub run dev
```

## Déploiement sur Vercel

Ce dépôt inclut un fichier `vercel.json` prêt pour Vercel (build du frontend `@workspace/opportunity-hub` et routage SPA).
Pour les variables d'environnement sur Vercel, configurez `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`.
