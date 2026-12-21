'use client';
import { Column, DataColumn, DataTable, Grid, Row, Text } from '@umami/react-zen';
import { useMemo } from 'react';
import { WebsiteControls } from '@/app/(main)/websites/[websiteId]/WebsiteControls';
import Link from '@/components/common/Link';
import { LoadingPanel } from '@/components/common/LoadingPanel';
import { Panel } from '@/components/common/Panel';
import {
  useDateRange,
  useEventDataPivotQuery,
  useStageMartialStatsQuery,
  useTimezone,
  useWebsiteMetricsQuery,
  useWebsiteStatsQuery,
} from '@/components/hooks';
import { DownloadButton } from '@/components/input/DownloadButton';
import { MetricCard } from '@/components/metrics/MetricCard';
import { MetricsBar } from '@/components/metrics/MetricsBar';
import { formatLongNumber } from '@/lib/format';

const STAGE_BASE_URL = 'https://www.stagemartial.com';

type PivotRow = { propertyKeys?: string[]; propertyValues?: string[] };

function pivotRows(data: unknown): PivotRow[] {
  const rows = (data as { data?: unknown } | undefined)?.data;
  return Array.isArray(rows) ? (rows as PivotRow[]) : [];
}

function propValue(row: PivotRow, key: string): string | undefined {
  const index = row.propertyKeys?.indexOf(key) ?? -1;
  return index >= 0 ? row.propertyValues?.[index] : undefined;
}

function countBy(rows: PivotRow[], key: string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const value = propValue(row, key);
    if (!value) continue;
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return counts;
}

function decodeSlug(urlPath: string) {
  const raw = urlPath.replace(/^\/stage\//, '').replace(/\/+$/, '');
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function stageLabel(slug: string) {
  return slug
    .replace(/-[0-9a-f]{4}$/i, '')
    .split('-')
    .filter(Boolean)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function mergeBreakdown(views: Map<string, number>, clicks: Map<string, number>) {
  const names = new Set<string>([...views.keys(), ...clicks.keys()]);
  return [...names]
    .map(name => {
      const v = views.get(name) ?? 0;
      const c = clicks.get(name) ?? 0;
      return { name, views: v, clicks: c, ctr: v > 0 ? (c / v) * 100 : 0 };
    })
    .sort((a, b) => b.views - a.views || b.clicks - a.clicks)
    .slice(0, 15);
}

export function PilotagePage({ websiteId }: { websiteId: string }) {
  const { timezone } = useTimezone();
  const { dateCompare, hasComparison, isAllTime } = useDateRange({ timezone });

  const statsQuery = useWebsiteStatsQuery({ websiteId, compare: dateCompare?.compare });
  const stageQuery = useStageMartialStatsQuery(websiteId);
  const referrersQuery = useWebsiteMetricsQuery(websiteId, { type: 'referrer', limit: 10 });
  const eventsQuery = useWebsiteMetricsQuery(websiteId, { type: 'event', limit: 10 });
  const viewPivotQuery = useEventDataPivotQuery(websiteId, 'stage_view');
  const clickPivotQuery = useEventDataPivotQuery(websiteId, 'stage_click');
  const searchPivotQuery = useEventDataPivotQuery(websiteId, 'search');
  const alertPivotQuery = useEventDataPivotQuery(websiteId, 'stage_alert_signup');

  const stats = statsQuery.data;
  const comparison = stats?.comparison;
  const stageStats = stageQuery.data ?? [];

  const stageRows = useMemo(
    () =>
      stageStats
        .map(row => {
          const slug = decodeSlug(row.urlPath);
          return {
            ...row,
            slug,
            label: stageLabel(slug),
            href: `${STAGE_BASE_URL}/stage/${slug}`,
            ctr: row.views > 0 ? (row.clicks / row.views) * 100 : 0,
          };
        })
        .sort((a, b) => b.views - a.views || b.clicks - a.clicks)
        .slice(0, 15),
    [stageStats],
  );

  const stageTotals = useMemo(
    () =>
      stageStats.reduce(
        (acc, row) => ({
          views: acc.views + row.views,
          visitors: acc.visitors + row.visitors,
          clicks: acc.clicks + row.clicks,
        }),
        { views: 0, visitors: 0, clicks: 0 },
      ),
    [stageStats],
  );

  const ctr = stageTotals.views > 0 ? (stageTotals.clicks / stageTotals.views) * 100 : 0;
  const bounceRate =
    stats && stats.visits > 0 ? (Math.min(stats.visits, stats.bounces) / stats.visits) * 100 : 0;

  const viewRows = useMemo(() => pivotRows(viewPivotQuery.data), [viewPivotQuery.data]);
  const clickRows = useMemo(() => pivotRows(clickPivotQuery.data), [clickPivotQuery.data]);
  const searchRows = useMemo(() => pivotRows(searchPivotQuery.data), [searchPivotQuery.data]);
  const alertRows = useMemo(() => pivotRows(alertPivotQuery.data), [alertPivotQuery.data]);

  const disciplines = useMemo(
    () => mergeBreakdown(countBy(viewRows, 'discipline'), countBy(clickRows, 'discipline')),
    [viewRows, clickRows],
  );
  const regions = useMemo(
    () => mergeBreakdown(countBy(viewRows, 'region'), countBy(clickRows, 'region')),
    [viewRows, clickRows],
  );
  const versions = useMemo(
    () =>
      [...countBy(viewRows, 'app_version').entries()]
        .map(([version, views]) => ({ version, views }))
        .sort((a, b) => b.views - a.views),
    [viewRows],
  );

  const searches = useMemo(() => {
    const map = new Map<string, { query: string; count: number; zero: number }>();
    for (const row of searchRows) {
      const query = propValue(row, 'query')?.trim();
      if (!query) continue;
      const results = Number(propValue(row, 'results_count') ?? 0);
      const entry = map.get(query) ?? { query, count: 0, zero: 0 };
      entry.count += 1;
      if (results === 0) entry.zero += 1;
      map.set(query, entry);
    }
    return [...map.values()].sort((a, b) => b.count - a.count).slice(0, 15);
  }, [searchRows]);

  const alertDisciplines = useMemo(
    () =>
      [...countBy(alertRows, 'discipline').entries()]
        .map(([discipline, count]) => ({ discipline, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 15),
    [alertRows],
  );

  const referrers = referrersQuery.data ?? [];
  const events = eventsQuery.data ?? [];

  return (
    <Column gap="3">
      <WebsiteControls websiteId={websiteId} />
      <LoadingPanel
        data={stats}
        isLoading={statsQuery.isLoading}
        isFetching={statsQuery.isFetching}
        error={statsQuery.error}
        minHeight="136px"
      >
        <MetricsBar>
          <MetricCard
            label="Visiteurs"
            value={stats?.visitors ?? 0}
            previousValue={comparison?.visitors}
            change={stats && comparison ? stats.visitors - comparison.visitors : 0}
            showChange={!isAllTime && hasComparison}
            formatValue={formatLongNumber}
          />
          <MetricCard
            label="Pages vues"
            value={stats?.pageviews ?? 0}
            previousValue={comparison?.pageviews}
            change={stats && comparison ? stats.pageviews - comparison.pageviews : 0}
            showChange={!isAllTime && hasComparison}
            formatValue={formatLongNumber}
          />
          <MetricCard
            label="Vues fiches stage"
            value={stageTotals.views}
            formatValue={formatLongNumber}
          />
          <MetricCard
            label="Clics CTA inscription"
            value={stageTotals.clicks}
            formatValue={formatLongNumber}
          />
          <MetricCard
            label="Taux de clic CTA"
            value={ctr}
            formatValue={n => `${Number(n).toFixed(1)} %`}
          />
          <MetricCard
            label="Taux de rebond"
            value={bounceRate}
            formatValue={n => `${Math.round(Number(n))} %`}
            reverseColors
          />
        </MetricsBar>
      </LoadingPanel>

      <Panel
        title="Stages les plus consultés"
        description="Top 15 des fiches stage : pageviews, visiteurs uniques et clics CTA."
        allowFullscreen
        toolbar={
          <DownloadButton
            filename="stagemartial-top-stages"
            data={stageRows.map(r => ({
              stage: r.label,
              slug: r.slug,
              views: r.views,
              visitors: r.visitors,
              clicks: r.clicks,
              ctr: Number(r.ctr.toFixed(1)),
            }))}
          />
        }
      >
        <LoadingPanel
          data={stageRows}
          isLoading={stageQuery.isLoading}
          isFetching={stageQuery.isFetching}
          error={stageQuery.error}
          minHeight="300px"
        >
          <DataTable data={stageRows}>
            <DataColumn id="label" label="Stage">
              {(row: any) => (
                <Link href={row.href} target="_blank" rel="noreferrer">
                  {row.label}
                </Link>
              )}
            </DataColumn>
            <DataColumn id="views" label="Vues" align="end" />
            <DataColumn id="visitors" label="Visiteurs" align="end" />
            <DataColumn id="clicks" label="Clics CTA" align="end" />
            <DataColumn id="ctr" label="Taux de clic" align="end">
              {(row: any) => `${Number(row.ctr).toFixed(1)} %`}
            </DataColumn>
          </DataTable>
        </LoadingPanel>
      </Panel>

      <Grid columns={{ base: '1fr', lg: '1fr 1fr' }} gap="3">
        <Panel
          title="Conversion par discipline"
          description="Événements stage_view → stage_click (top 15)."
          toolbar={<DownloadButton filename="stagemartial-disciplines" data={disciplines} />}
        >
          <DataTable data={disciplines}>
            <DataColumn id="name" label="Discipline" />
            <DataColumn id="views" label="Vues" align="end" />
            <DataColumn id="clicks" label="Clics CTA" align="end" />
            <DataColumn id="ctr" label="Taux de clic" align="end">
              {(row: any) => `${Number(row.ctr).toFixed(1)} %`}
            </DataColumn>
          </DataTable>
        </Panel>
        <Panel
          title="Conversion par région"
          description="Événements stage_view → stage_click (top 15)."
          toolbar={<DownloadButton filename="stagemartial-regions" data={regions} />}
        >
          <DataTable data={regions}>
            <DataColumn id="name" label="Région" />
            <DataColumn id="views" label="Vues" align="end" />
            <DataColumn id="clicks" label="Clics CTA" align="end" />
            <DataColumn id="ctr" label="Taux de clic" align="end">
              {(row: any) => `${Number(row.ctr).toFixed(1)} %`}
            </DataColumn>
          </DataTable>
        </Panel>
      </Grid>

      <Grid columns={{ base: '1fr', lg: '1fr 1fr' }} gap="3">
        <Panel
          title="Recherches"
          description="Requêtes saisies et recherches sans résultat (à traiter en contenu/partenariats)."
          toolbar={<DownloadButton filename="stagemartial-recherches" data={searches} />}
        >
          <DataTable data={searches}>
            <DataColumn id="query" label="Recherche" />
            <DataColumn id="count" label="Occurrences" align="end" />
            <DataColumn id="zero" label="Sans résultat" align="end" />
          </DataTable>
        </Panel>
        <Panel
          title="Abonnements alertes"
          description="Inscriptions aux alertes e-mail par discipline."
          toolbar={<DownloadButton filename="stagemartial-alertes" data={alertDisciplines} />}
        >
          <DataTable data={alertDisciplines}>
            <DataColumn id="discipline" label="Discipline" />
            <DataColumn id="count" label="Inscriptions" align="end" />
          </DataTable>
        </Panel>
      </Grid>

      <Grid columns={{ base: '1fr', lg: '1fr 1fr' }} gap="3">
        <Panel
          title="Référents"
          description="Principales sources de trafic."
          toolbar={<DownloadButton filename="stagemartial-referents" data={referrers} />}
        >
          <DataTable data={referrers}>
            <DataColumn id="x" label="Référent">
              {(row: any) => row.x || '(direct)'}
            </DataColumn>
            <DataColumn id="y" label="Visites" align="end" />
          </DataTable>
        </Panel>
        <Panel
          title="Événements suivis"
          description="Volumes des événements personnalisés."
          toolbar={<DownloadButton filename="stagemartial-evenements" data={events} />}
        >
          <DataTable data={events}>
            <DataColumn id="x" label="Événement" />
            <DataColumn id="y" label="Occurrences" align="end" />
          </DataTable>
        </Panel>
      </Grid>

      <Panel
        title="Versions livrées"
        description="Version du front StageMartial (propriété app_version envoyée avec chaque événement)."
        toolbar={<DownloadButton filename="stagemartial-versions" data={versions} />}
      >
        {versions.length === 0 ? (
          <Row padding="4">
            <Text>Aucune donnée de version sur cette période.</Text>
          </Row>
        ) : (
          <DataTable data={versions}>
            <DataColumn id="version" label="Version" />
            <DataColumn id="views" label="Vues de fiches" align="end" />
          </DataTable>
        )}
      </Panel>
    </Column>
  );
}
