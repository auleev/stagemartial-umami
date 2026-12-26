import { renderHook } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { STAGE_MARTIAL_WEBSITE_ID } from '@/lib/stagemartial';
import { useWebsiteNavItems } from './useWebsiteNavItems';

vi.mock('./useConfig', () => ({ useConfig: () => ({ cloudMode: false }) }));
vi.mock('./useMessages', () => ({
  useMessages: () => ({
    t: (key: string) => key,
    labels: new Proxy({}, { get: (_target, key) => String(key) }),
  }),
}));
vi.mock('./useNavigation', () => ({
  useNavigation: () => ({ pathname: '', renderUrl: (path: string) => path }),
}));

function getNavigationIds(websiteId: string) {
  return renderHook(() => useWebsiteNavItems(websiteId)).result.current.items.flatMap(section =>
    section.items.map(item => item.id),
  );
}

test('shows StageMartial reports only for the StageMartial website', () => {
  expect(getNavigationIds(STAGE_MARTIAL_WEBSITE_ID)).toEqual(
    expect.arrayContaining(['pilotage', 'stages', 'overview', 'events', 'goals']),
  );

  expect(getNavigationIds('another-website-id')).not.toEqual(
    expect.arrayContaining(['pilotage', 'stages']),
  );
  expect(getNavigationIds('another-website-id')).toEqual(
    expect.arrayContaining(['overview', 'events', 'goals']),
  );
});