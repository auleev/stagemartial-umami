import { getQueryFilters, parseRequest } from '@/lib/request';
import { json, unauthorized } from '@/lib/response';
import { filterParams, withDateRange } from '@/lib/schema';
import { canViewWebsiteSection } from '@/permissions';
import { getStageMartialStats } from '@/queries/sql/stages/getStageMartialStats';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ websiteId: string }> },
) {
  const schema = withDateRange({
    ...filterParams,
  });

  const { auth, query, error } = await parseRequest(request, schema);

  if (error) {
    return error();
  }

  const { websiteId } = await params;

  if (
    !(await canViewWebsiteSection(auth, websiteId, [
      'overview',
      'events',
      'sessions',
      'compare',
      'breakdown',
      'utm',
      'attribution',
    ]))
  ) {
    return unauthorized();
  }

  const filters = await getQueryFilters(query, websiteId);
  const data = await getStageMartialStats(websiteId, filters);

  return json(data);
}
