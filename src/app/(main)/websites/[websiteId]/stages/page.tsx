import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isStageMartialWebsite } from '@/lib/stagemartial';
import { StagesPage } from './StagesPage';

export default async function ({ params }: { params: Promise<{ websiteId: string }> }) {
  const { websiteId } = await params;

  if (!isStageMartialWebsite(websiteId)) {
    notFound();
  }

  return <StagesPage websiteId={websiteId} />;
}

export const metadata: Metadata = {
  title: 'Stages',
};
