import type { Metadata } from 'next';
import { PilotagePage } from './PilotagePage';

export default async function ({ params }: { params: Promise<{ websiteId: string }> }) {
  const { websiteId } = await params;

  return <PilotagePage websiteId={websiteId} />;
}

export const metadata: Metadata = {
  title: 'Pilotage',
};
