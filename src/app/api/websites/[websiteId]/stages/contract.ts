import { z } from 'zod';
import { defineOperation } from '@/openapi/operation';
import { badRequestResponse, jsonResponse, unauthorizedResponse } from '@/openapi/schemas';
import { websiteIdPathSchema } from '../../response-schema';
import { analyticsQuerySchema } from '../analytics-schema';

const stageMartialStatSchema = z
  .object({
    urlPath: z.string(),
    views: z.number().int().nonnegative(),
    visitors: z.number().int().nonnegative(),
    clicks: z.number().int().nonnegative(),
  })
  .meta({ id: 'StageMartialStat' });

export const operations = [
  defineOperation({
    method: 'get',
    path: '/api/websites/{websiteId}/stages',
    audience: 'public',
    auth: 'bearer-or-share',
    operation: {
      operationId: 'getStageMartialStats',
      summary: 'Get StageMartial stage-level stats',
      description:
        'Aggregates pageviews and stage_click events by /stage/* URL for the selected period and filters.',
      tags: ['Websites'],
      requestParams: { path: websiteIdPathSchema, query: analyticsQuerySchema },
      responses: {
        '200': jsonResponse(
          z.array(stageMartialStatSchema).meta({ id: 'StageMartialStats' }),
          'Stage-level stats ordered by views.',
        ),
        '400': badRequestResponse,
        '401': unauthorizedResponse,
      },
    },
  }),
] as const;
