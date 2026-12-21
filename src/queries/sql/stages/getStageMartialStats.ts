import clickhouse from '@/lib/clickhouse';
import { EVENT_TYPE } from '@/lib/constants';
import { CLICKHOUSE, PRISMA, runQuery } from '@/lib/db';
import prisma from '@/lib/prisma';
import type { QueryFilters } from '@/lib/types';

const FUNCTION_NAME = 'getStageMartialStats';

export interface StageMartialStat {
  urlPath: string;
  views: number;
  visitors: number;
  clicks: number;
}

/**
 * Rapport spécifique StageMartial : agrège par fiche stage (`/stage/:slug`) les
 * pages vues et les clics sur les boutons d'inscription (`stage_click` émis par
 * le tracker Umami de stagemartial.com). Requête volontairement bornée à 200
 * fiches et compatible PostgreSQL (Prisma) / ClickHouse.
 */
export async function getStageMartialStats(
  ...args: [websiteId: string, filters: QueryFilters]
): Promise<StageMartialStat[]> {
  return runQuery({
    [PRISMA]: () => relationalQuery(...args),
    [CLICKHOUSE]: () => clickhouseQuery(...args),
  });
}

function normalize(rows: unknown): StageMartialStat[] {
  const list = Array.isArray(rows) ? (rows as any[]) : [];
  return list
    .map(row => ({
      urlPath: String(row?.urlPath ?? ''),
      views: Number(row?.views ?? 0),
      visitors: Number(row?.visitors ?? 0),
      clicks: Number(row?.clicks ?? 0),
    }))
    .filter(row => row.urlPath.startsWith('/stage/'));
}

async function relationalQuery(websiteId: string, filters: QueryFilters) {
  const { rawQuery, parseFilters } = prisma;
  const { filterQuery, cohortQuery, joinSessionQuery, queryParams } = parseFilters({
    ...filters,
    websiteId,
  });

  const rows = await rawQuery(
    `
    select
      website_event.url_path as "urlPath",
      sum(case when website_event.event_type = ${EVENT_TYPE.pageView} then 1 else 0 end)::int as "views",
      count(distinct case when website_event.event_type = ${EVENT_TYPE.pageView} then website_event.session_id end)::int as "visitors",
      sum(case when website_event.event_type = ${EVENT_TYPE.customEvent} and website_event.event_name = 'stage_click' then 1 else 0 end)::int as "clicks"
    from website_event
    ${cohortQuery}
    ${joinSessionQuery}
    where website_event.website_id = {{websiteId::uuid}}
      and website_event.created_at between {{startDate}} and {{endDate}}
      and website_event.url_path like '/stage/%'
      and (
        website_event.event_type = ${EVENT_TYPE.pageView}
        or (website_event.event_type = ${EVENT_TYPE.customEvent} and website_event.event_name = 'stage_click')
      )
      ${filterQuery}
    group by website_event.url_path
    order by "views" desc, "clicks" desc
    limit 200
    `,
    queryParams,
    FUNCTION_NAME,
  );

  return normalize(rows);
}

async function clickhouseQuery(websiteId: string, filters: QueryFilters) {
  const { rawQuery, parseFilters } = clickhouse;
  const { filterQuery, cohortQuery, queryParams } = parseFilters({
    ...filters,
    websiteId,
  });

  const rows = await rawQuery(
    `
    select
      url_path as "urlPath",
      countIf(event_type = ${EVENT_TYPE.pageView}) as "views",
      uniqExactIf(session_id, event_type = ${EVENT_TYPE.pageView}) as "visitors",
      countIf(event_type = ${EVENT_TYPE.customEvent} and event_name = 'stage_click') as "clicks"
    from website_event
    ${cohortQuery}
    where website_id = {websiteId:UUID}
      and created_at between {startDate:DateTime64} and {endDate:DateTime64}
      and url_path like '/stage/%'
      and (
        event_type = ${EVENT_TYPE.pageView}
        or (event_type = ${EVENT_TYPE.customEvent} and event_name = 'stage_click')
      )
      ${filterQuery}
    group by url_path
    order by "views" desc, "clicks" desc
    limit 200
    `,
    queryParams,
    FUNCTION_NAME,
  );

  return normalize(rows);
}
