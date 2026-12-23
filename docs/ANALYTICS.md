# Analytics — StageMartial (Umami)

> **Objectif** : documenter ce qui est mesuré, où le lire dans Umami, comment s'en servir pour décider, et le plan de mesure de l'app Flutter.
> **Instance** : `https://analytics.stagemartial.com` — website `805ff93f-a7dc-4702-9cde-252966847b19`.
> **Dernière mise à jour** : 2026-12-21 (événements espace organisateur Flutter).
> Exploitation technique : `docs/OPERATIONS.md`.

## 1. Chaîne de mesure

```
stagemartial.com (SPA Vercel)
  ├─ script Umami   https://analytics.stagemartial.com/script.js
  │                 data-domains="stagemartial.com,www.stagemartial.com"
  │                 data-website-id="805ff93f-…"
  └─ helper front   src/lib/umami.ts  → window.umami.track(event, props)
                     (app_version ajoutée automatiquement à chaque événement)
```

- **Cookieless** : pas de cookie, pas de donnée personnelle dans les événements (identifiant de stage public, canal, discipline, région, version).
- Les compteurs first-party Supabase (`event_views`, `event_clicks`) restent la source pour les badges « vus » et les statistiques internes ; Umami sert au pilotage comportemental et à l'acquisition.
- Le suivi est **désactivé** sur les previews (`data-domains` limite aux deux domaines de production).

## 2. Événements émis (web)

| Événement | Quand | Propriétés | Usage décisionnel |
|---|---|---|---|
| pageview (auto) | chaque page | `url_path`, référent, pays/ville, appareil… | trafic, contenu, acquisition |
| `stage_view` | première ouverture d'une fiche par session | `stage_id`, `discipline`, `region`, `app_version` | demande par discipline/région, versions |
| `stage_click` | clic sur le bouton d'inscription (fiche + barre collante) | `stage_id`, `channel` (`phone`/`external`), `discipline`, `region`, `app_version` | conversion fiche → CTA |
| `stage_pdf` | téléchargement du PDF | `stage_id`, `discipline`, `region`, `app_version` | intérêt documentaire |
| `stage_alert_signup` | inscription à une alerte e-mail (après succès, hors « déjà inscrit ») | `source`, `discipline`, `region` | demande non couverte, futures campagnes |
| `search` | recherche saisie dans `/stages` (1 événement par requête debouncée traitée) | `query`, `results_count`, `discipline`, `region` | requêtes sans résultat → contenu/partenariats |
| `invite_club_open` | ouverture du formulaire « Inviter un club » | `discipline` | intérêt clubs |
| `claim_request_open` | ouverture « Revendiquer ce stage » | `stage_id` | intérêt revendication |

**Version livrée** : `trackUmami` injecte `app_version` (= `package.json` + suffixe build Vite, ex. `1.0.1+abc1234`) dans chaque événement. La page **Pilotage → Versions livrées** montre les versions actives sur la période.

## 3. Où lire quoi dans Umami

| Page | Contenu | Décision |
|---|---|---|
| **Overview** | visiteurs, vues, rebond, durée, courbe | santé du trafic |
| **Pilotage** (nouveau) | KPI globaux + stage, disciplines/régions (vues, clics, CTR), top stages, recherches (dont 0 résultat), alertes, référents, événements, versions | revue hebdo et priorités produit |
| **Stages** (`Behavior → Stages`) | tableau détaillé des fiches `/stage/*` (vues, visiteurs, clics, CTR) | quelles fiches pousser / corriger |
| **Breakdown** | classement par page, référent, pays, région, appareil, UTM | acquisition et audience |
| **Events** | volumes par événement et propriétés | usage des CTA, alertes, recherches |
| **Goals / Funnels** | créés dans l'UI (point 3) : goal `stage_click`, funnel `stage_view → stage_click` | taux de conversion |
| **Boards** | tableau de bord partageable | diffusion / suivi |

Les boutons **Exporter CSV** (icône téléchargement) sont présents sur les tableaux Pilotage et Stages.

## 4. Grille de lecture / décisions

| Question | Indicateur | Seuil / action |
|---|---|---|
| Quelle discipline/région intéresse ? | Pilotage → Disciplines / Régions (vues + CTR) | fort volume + fort CTR → contenu, newsletters, partenariats ; fort volume + faible CTR → fiche/offre à clarifier |
| Quelles fiches poussent ? | Stages / Pilotage → top stages | vues élevées + CTR correct → mettre en avant ; vues faibles + CTR élevé → promouvoir |
| Quel canal amène du trafic utile ? | Référents / UTM / Compare | canal avec clics CTA → réinvestir ; rebond élevé → ajuster le message |
| Le catalogue couvre-t-il la demande ? | Recherches sans résultat | créer/importer des stages ou contacter des clubs sur ces disciplines/régions |
| Les alertes servent-elles ? | Alertes par discipline | discipline très demandée → prioriser la collecte de stages et la communication |
| Les clubs sont-ils réceptifs ? | `invite_club_open`, `claim_request_open` | volume → prioriser la prospection |
| Une release régresse-t-elle ? | Versions livrées + Compare | chute de CTR sur nouvelle version → vérifier fiche/CTA |

## 5. App Flutter (implémenté)

L'app compagnon est compilée (pas de hot-patch) ; tout changement d'événement doit être validé avant build.

**Transport** : `lib/services/analytics_service.dart` envoie en best-effort
(`POST https://analytics.stagemartial.com/api/send`, timeout 5 s, erreurs avalées) :
- `website: 805ff93f-a7dc-4702-9cde-252966847b19`, `hostname: app.stagemartial.com`,
  `url`/`screen` virtuels `/app/...`, `tag: flutter`, `id` = identifiant d'installation
  anonyme (UUID local `SharedPreferences`), `language: fr` ;
- chaque événement porte `data: { platform: 'flutter', app_version, os, ... }` ;
- **opt-out** : interrupteur « Statistiques anonymes » dans l'onglet **Publier** (`analytics_enabled`) ;
- aucune donnée personnelle, aucune position, aucun contenu utilisateur.

**Événements émis** :
- `app_open` au démarrage (bootstrap) ;
- `screen_view` (pageview sans `name`) : `/app/agenda`, `/app/explorer`, `/app/disciplines`, `/app/favorites`, `/app/publish` ;
- `stage_view` (1×/session/app) : `{ stage_id, discipline?, region? }` ;
- `stage_click` : `{ stage_id, channel: 'external' | 'share' | 'calendar' | 'itinerary' | 'ics' | 'alert' | 'organizer' | 'poster_zoom' | 'breadcrumb_discipline' | 'breadcrumb_region', discipline?, region? }` ;
- `favorite_add` / `favorite_remove` : `{ stage_id, discipline?, region? }` ;
- `search` : `{ query, results_count, discipline?, period, near_me, has_location, radius_km, free_only }` (debounce 350 ms ; jamais de coordonnées ni de libellé de lieu) ;
- `discipline_view` : `{ discipline, name }` ;
- `deep_link_open` : `{ path }` ;
- `publish_cta` : `{ path }` ;
- `explore_filter` : `{ discipline?, period }` ;
- **organisateur** (tous avec `role: organizer`, sans PII, écrans `/app/...` virtuels) :
  - `organizer_signup` / `organizer_login` : à la création de compte / connexion réussie ;
  - `org_created` : `{ credits_granted, joined_network }` après `create_organization` ;
  - `poster_import_started` : `{ source: 'camera' | 'gallery' | 'text' }` ;
  - `poster_extracted` : `{ source, confidence, has_poster }` (score factuel 0–100) ;
  - `poster_import_failed` : `{ source, error_code, status }` (ex. `rate_limited`, `no_extraction`, `override_blocked`) ;
  - `stage_saved` : `{ mode: 'create' | 'edit', event_type }` ;
  - `stage_published` : `{ result: 'published' | 'pending' }` (statut réel relu en base) ;
  - `stage_cancelled` : annulation avec motif ;
  - `pack_viewed` : `{ source: 'credits_screen' | 'tarifs_web' | 'ai_blocked' }`.

**Version livrée** : `app_version = version+build` (`PackageInfo`), ex. `1.1.3+5` ;
visible dans **Publier**, **Mon compte** et dans **Pilotage → Versions livrées** pour les événements `stage_view`.

## 6. RGPD

Mesure d'audience sans cookie ni donnée personnelle. Les événements ne contiennent que des identifiants publics (`stage_id`, slugs) et des libellés (discipline, région, version). Ne jamais envoyer d'e-mail, de nom, de téléphone ni de rechercher un utilisateur. Session replay/heatmaps : voir `docs/OPERATIONS.md` (vérifier/consentement).

## 7. Versions livrées (référence)

| Composant | Version | Où c'est visible |
|---|---|---|
| Site StageMartial | `1.0.1` (+ suffixe build Vite, ex. `1.0.1+abc1234`) | pied de page / `AppVersion`, événements `app_version` |
| Umami fork | `3.5.0` | `package.json`, dashboard |
| App Flutter | `1.1.3+5` (`pubspec.yaml`, `PackageInfo`) | onglet Publier / Mon compte, événements `app_version` (`platform=flutter`), dont parcours organisateur (`role=organizer`) |
