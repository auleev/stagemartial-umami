import { keepPreviousData } from '@tanstack/react-query';
import type { ReactQueryOptions } from '@/lib/types';
import { useApi } from '../useApi';
import { useDateParameters } from '../useDateParameters';
import { useFilterParameters } from '../useFilterParameters';

export type StageMartialStat = {
  urlPath: string;
  views: number;
  visitors: number;
  clicks: number;
};

export function useStageMartialStatsQuery(
  websiteId: string,
  options?: ReactQueryOptions<StageMartialStat[]>,
) {
  const { get, useQuery } = useApi();
  const { startAt, endAt } = useDateParameters();
  const filters = useFilterParameters();

  return useQuery<StageMartialStat[]>({
    queryKey: ['websites:stage-martial', { websiteId, startAt, endAt, ...filters }],
    queryFn: async () =>
      get(`/websites/${websiteId}/stages`, {
        startAt,
        endAt,
        ...filters,
      }),
    enabled: !!websiteId,
    placeholderData: keepPreviousData,
    ...options,
  });
}
