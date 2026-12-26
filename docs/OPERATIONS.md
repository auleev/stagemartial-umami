# Exploitation — StageMartial Umami

> Fork Umami v3.5.0 (MIT) utilisé pour la mesure d'audience de `stagemartial.com`.
> Production : `https://analytics.stagemartial.com` — Vercel + Next.js.

## 1. Production

| Élément | Valeur |
|---|---|
| Repo | `auleev/stagemartial-umami` (upstream : `umami-software/umami`) |
| Hébergement | Vercel — déploiement automatique sur push `master` |
| Base | PostgreSQL via `DATABASE_URL` (driver Prisma) ; `DIRECT_DATABASE_URL` pour les migrations ; ClickHouse possible si `CLICKHOUSE_URL` |
| Website StageMartial | `805ff93f-a7dc-4702-9cde-252966847b19` |
| Script tracker | `https://analytics.stagemartial.com/script.js` |

Variables d'environnement principales (à définir dans Vercel, jamais dans le dépôt) :
`DATABASE_URL`, `DIRECT_DATABASE_URL`, `APP_SECRET`, éventuellement `REDIS_URL`,
`CLOUD_URL`/`CLICKHOUSE_URL` (non utilisés ici), `DISABLE_TELEMETRY=1` si souhaité.

## 2. Déploiement & rollback

- `git push origin master` → build Vercel (`pnpm build` : génération Prisma, tracker, geo,
  OpenAPI, packages, Next).
- **Rollback** : Vercel → Deployments → promouvoir le déploiement précédent. La base n'est
  pas rollbackée par un rollback front.
- Vérifier après déploiement : `/login`, `/script.js` (200), un envoi de pageview test,
  logs Vercel.

## 3. Migrations de base (explicite)

Le build Vercel **n'applique plus** `prisma migrate deploy` par défaut
(`scripts/check-db.js` l'ignore si `VERCEL` est défini sans `RUN_DB_MIGRATIONS=1`).
Procédure :

1. **Sauvegarder** la base (snapshot/backup fournisseur) avant toute migration.
2. Appliquer depuis un poste avec `DATABASE_URL`/`DIRECT_DATABASE_URL` de production :
   `pnpm db:migrate`.
3. Ou, pour une release ponctuelle : définir `RUN_DB_MIGRATIONS=1` dans Vercel, déployer,
   puis retirer la variable.
4. Vérifier les logs (`prisma migrate deploy`, version base ≥ 9.4).

`SKIP_DB_MIGRATION=1` reste disponible pour sauter entièrement `check:db`.

## 4. Mises à jour upstream

Le fork contient des ajouts StageMartial. Pour mettre à jour :

```bash
git remote add upstream https://github.com/umami-software/umami.git  # une fois
git fetch upstream
git rebase upstream/master
```

Fichiers/surcouches locales à préserver au rebase :
- `src/queries/sql/stages/getStageMartialStats.ts`
- `src/app/api/websites/[websiteId]/stages/route.ts`
- `src/components/hooks/queries/useStageMartialStatsQuery.ts`
- `src/app/(main)/websites/[websiteId]/stages/{page.tsx,StagesPage.tsx}`
- `src/app/(main)/websites/[websiteId]/pilotage/page.tsx`
- `src/components/hooks/useWebsiteNavItems.tsx` (entrées « Stages » et « Pilotage »)
- `src/lib/stagemartial.ts` (ID autorisé pour ces rapports)
- `src/components/hooks/index.ts` (export du hook)
- `scripts/check-db.js` (garde migrations Vercel), `vercel.json`, `docs/OPERATIONS.md`

Tester (`pnpm test`, `pnpm build`) avant de pousser.

## 5. Rapports « Stages » et « Pilotage »

- Les menus et pages « Stages » et « Pilotage » sont réservés au website StageMartial dont
  l'ID est défini dans `src/lib/stagemartial.ts`. Si ce website est recréé avec un nouvel ID,
  mettre à jour cette constante.
- **Pilotage** (menu Traffic → Pilotage) : KPI globaux + conversion, disciplines/régions,
  top stages, recherches (dont sans résultat), alertes, référents, événements, versions livrées.
- **Stages** (menu Behavior → Stages) : vues/visiteurs des pages `/stage/*`, clics CTA
  (`stage_click`, `phone`/`external`), taux de clic par fiche.
- Documentation complète (événements, propriétés, décisions, plan Flutter) :
  [`docs/ANALYTICS.md`](./ANALYTICS.md).

API associée : `GET /api/websites/:websiteId/stages` (mêmes filtres de date/permissions
que les autres endpoints du dashboard ; requête bornée à 200 fiches).

## 6. RGPD & confidentialité

- Umami est **sans cookie** par défaut ; le tracker StageMartial n'envoie que des
  événements sans donnée personnelle (`stage_id` public, canal de clic).
- Vérifier dans les réglages du website que les fonctions **session replay / heatmaps /
  error tracking** restent désactivées si non nécessaires ; sinon vérifier le masquage
  des saisies et la durée de rétention, et l'aligner sur `/confidentialite`.
- Les IP ne sont pas stockées par défaut ; ne pas activer `CLIENT_IP_HEADER` sans
  mise à jour de la politique.
- Sous-traitants à documenter : Supabase/Lovable Cloud (base site), Vercel, Umami
  (ce projet), Resend, Stripe, Clarity, Sentry.

## 7. Supervision

- Logs Vercel + dashboard Umami (`/websites/:id`).
- Vérifier périodiquement `/script.js` et le flux de collecte (`/api/send`) ; si le
  trafic tombe à zéro, contrôler d'abord `data-domains` dans `index.html` du site
  (`stagemartial.com,www.stagemartial.com`).
