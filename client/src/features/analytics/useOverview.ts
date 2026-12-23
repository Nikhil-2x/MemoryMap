import type { AnalyticsDto } from '@memorymap/shared';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../services/api';

export const useOverview = () =>
  useQuery({
    queryKey: ['analytics'],
    queryFn: () => api.get<AnalyticsDto>('/analytics/overview'),
  });
