'use client';
import { Column, DataColumn, DataTable, Text } from '@umami/react-zen';
import { useMemo } from 'react';
import { WebsiteControls } from '@/app/(main)/websites/[websiteId]/WebsiteControls';
import Link from '@/components/common/Link';
import { LoadingPanel } from '@/components/common/LoadingPanel';
import { Panel } from '@/components/common/Panel';
import { useStageMartialStatsQuery } from '@/components/hooks';
import { DownloadButton } from '@/components/input/DownloadButton';
import { MetricCard } from '@/components/metrics/MetricCard';
import { MetricsBar } from '@/components/metrics/MetricsBar';
import { formatLongNumber } from '@/lib/format';

const STAGE_BASE_URL = 'https://www.stagemartial.com';

function decodeSlug(urlPath: string) {
  const raw = urlPath.replace(/^\/stage\//, '').replace(/\/+$/, '');
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function stageLabel(slug: string) {
  const withoutHash = slug.replace(/-[0-9a-f]{4}$/i, '');
  return withoutHash
    .split('-')
    .filter(Boolean)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function StagesPage({ websiteId }: { websiteId: string }) {
  const { data = [], isLoading, isFetching, error } = useStageMartialStatsQuery(websiteId);

  const rows = useMemo(
    () =>
      data.map(row => {
        const slug = decodeSlug(row.urlPath);
        return {
          ...row,
          slug,
          label: stageLabel(slug),
          href: `${STAGE_BASE_URL}/stage/${slug}`,
          ctr: row.views > 0 ? (row.clicks / row.views) * 100 : 0,
        };
      }),
    [data],
  );

  const totals = useMemo(
    () =>
      rows.reduce(
        (acc, row) => ({
          views: acc.views + row.views,
          visitors: acc.visitors + row.visitors,
          clicks: acc.clicks + row.clicks,
        }),
        { views: 0, visitors: 0, clicks: 0 },
      ),
    [rows],
  );

  const ctr = totals.views > 0 ? (totals.clicks / totals.views) * 100 : 0;

  return (
    <Column gap="3">
      <WebsiteControls websiteId={websiteId} />
      <MetricsBar>
        <MetricCard
          label="Vues de fiches stage"
          value={totals.views}
          formatValue={formatLongNumber}
        />
        <MetricCard
          label="Visiteurs uniques (fiches)"
          value={totals.visitors}
          formatValue={formatLongNumber}
        />
        <MetricCard
          label="Clics CTA inscription"
          value={totals.clicks}
          formatValue={formatLongNumber}
        />
        <MetricCard
          label="Taux de clic CTA"
          value={ctr}
          formatValue={n => `${Number(n).toFixed(1)} %`}
        />
      </MetricsBar>
      <Panel
        title="Stages les plus consultés"
        description="Pages /stage/*, clics sur les boutons d'inscription (événement Umami stage_click) et taux de clic."
        allowFullscreen
        toolbar={
          <DownloadButton
            filename="stagemartial-stages"
            data={rows.map(r => ({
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
          data={rows}
          isLoading={isLoading}
          isFetching={isFetching}
          error={error}
          minHeight="400px"
          renderEmpty={() => (
            <Column alignItems="center" padding="8">
              <Text>Aucune donnée stage sur cette période.</Text>
            </Column>
          )}
        >
          <DataTable data={rows}>
            <DataColumn id="label" label="Stage">
              {(row: any) => (
                <Link href={row.href} target="_blank" rel="noreferrer">
                  {row.label}
                </Link>
              )}
            </DataColumn>
            <DataColumn id="slug" label="Slug" />
            <DataColumn id="views" label="Vues" align="end" />
            <DataColumn id="visitors" label="Visiteurs" align="end" />
            <DataColumn id="clicks" label="Clics CTA" align="end" />
            <DataColumn id="ctr" label="Taux de clic" align="end">
              {(row: any) => `${Number(row.ctr).toFixed(1)} %`}
            </DataColumn>
          </DataTable>
        </LoadingPanel>
      </Panel>
    </Column>
  );
}
