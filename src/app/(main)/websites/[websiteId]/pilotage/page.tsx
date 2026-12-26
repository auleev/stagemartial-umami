import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isStageMartialWebsite } from '@/lib/stagemartial';
import { PilotagePage } from './PilotagePage';

export default async function ({ params }: { params: Promise<{ websiteId: string }> }) {
  const { websiteId } = await params;

  if (!isStageMartialWebsite(websiteId)) {
    notFound();
  }

  return <PilotagePage websiteId={websiteId} />;
}

export const metadata: Metadata = {
  title: 'Pilotage',
};
