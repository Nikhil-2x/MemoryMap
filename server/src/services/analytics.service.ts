import type { AnalyticsDto } from '@memorymap/shared';
import { Types } from 'mongoose';
import { MemoryModel } from '../models/memory';
import { PhotoModel } from '../models/photo';

interface Totals {
  photos: number;
  located: number;
  undated: number;
  needsReview: number;
  favourites: number;
  firstDate: string | null;
  lastDate: string | null;
}

interface Facets {
  totals: Totals[];
  byMonth: { month: string; count: number }[];
  topLabels: { label: string; count: number }[];
}

const countWhen = (condition: unknown) => ({ $sum: { $cond: [condition, 1, 0] } });
const isMissing = (field: string) => ({ $eq: [`$${field}`, 'missing'] });

export async function getOverview(ownerId: string): Promise<AnalyticsDto> {
  const [facets, memories] = await Promise.all([
    PhotoModel.aggregate<Facets>([
      { $match: { ownerId: new Types.ObjectId(ownerId) } },
      // Leave the image bytes behind before grouping.
      {
        $project: {
          capturedLocalDate: 1,
          dateSource: 1,
          locationSource: 1,
          locationLabel: 1,
          isFavourite: 1,
        },
      },
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: null,
                photos: { $sum: 1 },
                located: countWhen({ $not: [isMissing('locationSource')] }),
                undated: countWhen(isMissing('dateSource')),
                needsReview: countWhen({
                  $or: [isMissing('locationSource'), isMissing('dateSource')],
                }),
                favourites: countWhen('$isFavourite'),
                firstDate: { $min: '$capturedLocalDate' },
                lastDate: { $max: '$capturedLocalDate' },
              },
            },
          ],
          byMonth: [
            { $match: { capturedLocalDate: { $exists: true } } },
            {
              $group: { _id: { $substrBytes: ['$capturedLocalDate', 0, 7] }, count: { $sum: 1 } },
            },
            { $sort: { _id: 1 } },
            { $project: { _id: 0, month: '$_id', count: 1 } },
          ],
          topLabels: [
            { $match: { locationLabel: { $exists: true } } },
            { $group: { _id: '$locationLabel', count: { $sum: 1 } } },
            { $sort: { count: -1, _id: 1 } },
            { $limit: 8 },
            { $project: { _id: 0, label: '$_id', count: 1 } },
          ],
        },
      },
    ]),
    MemoryModel.countDocuments({ ownerId }),
  ]);

  const result = facets[0];
  const totals = result?.totals[0];
  const photos = totals?.photos ?? 0;
  const located = totals?.located ?? 0;
  return {
    totals: {
      photos,
      located,
      unlocated: photos - located,
      undated: totals?.undated ?? 0,
      needsReview: totals?.needsReview ?? 0,
      favourites: totals?.favourites ?? 0,
      memories,
    },
    firstDate: totals?.firstDate ?? null,
    lastDate: totals?.lastDate ?? null,
    byMonth: result?.byMonth ?? [],
    topLabels: result?.topLabels ?? [],
  };
}
