import { beforeEach, expect, test, vi } from 'vitest';
import { STAGE_MARTIAL_WEBSITE_ID } from '@/lib/stagemartial';
import PilotageRoute from './pilotage/page';
import StagesRoute from './stages/page';

const mocks = vi.hoisted(() => ({
  notFound: vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND');
  }),
}));

vi.mock('next/navigation', () => ({ notFound: mocks.notFound }));
vi.mock('./pilotage/PilotagePage', () => ({
  PilotagePage: ({ websiteId }: { websiteId: string }) => <div data-website-id={websiteId} />,
}));
vi.mock('./stages/StagesPage', () => ({
  StagesPage: ({ websiteId }: { websiteId: string }) => <div data-website-id={websiteId} />,
}));

beforeEach(() => {
  mocks.notFound.mockClear();
});

test('blocks direct access to StageMartial reports for other websites', async () => {
  const params = Promise.resolve({ websiteId: 'another-website-id' });

  await expect(StagesRoute({ params })).rejects.toThrow('NEXT_NOT_FOUND');
  await expect(PilotageRoute({ params })).rejects.toThrow('NEXT_NOT_FOUND');
  expect(mocks.notFound).toHaveBeenCalledTimes(2);
});

test('allows direct access to StageMartial reports for the StageMartial website', async () => {
  const params = Promise.resolve({ websiteId: STAGE_MARTIAL_WEBSITE_ID });

  await expect(StagesRoute({ params })).resolves.toMatchObject({
    props: { websiteId: STAGE_MARTIAL_WEBSITE_ID },
  });
  await expect(PilotageRoute({ params })).resolves.toMatchObject({
    props: { websiteId: STAGE_MARTIAL_WEBSITE_ID },
  });
  expect(mocks.notFound).not.toHaveBeenCalled();
});