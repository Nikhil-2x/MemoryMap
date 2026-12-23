import { getOverview } from '../services/analytics.service';
import type { Handler } from '../types/http';
import { respond } from '../utils/respond';

export const overview: Handler = async (_req, res) => {
  respond(res, await getOverview(res.locals.userId));
};
