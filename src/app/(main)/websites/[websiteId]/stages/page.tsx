import type { Metadata } from 'next';
import { StagesPage } from './StagesPage';

export default async function ({ params }: { params: Promise<{ websiteId: string }> }) {
  const { websiteId } = await params;

  return <StagesPage websiteId={websiteId} />;
}

export const metadata: Metadata = {
  title: 'Stages',
};
