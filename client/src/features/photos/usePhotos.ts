import type {
  MapPhotosDto,
  PhotoDetailsInput,
  PhotoDto,
  PhotoMetadataInput,
  PhotoPageDto,
  TimelineDto,
} from '@memorymap/shared';
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { api, type Query } from '../../services/api';
import { refreshCollection } from '../../services/queryClient';

export const usePhotos = (query: Query, enabled = true) =>
  useQuery({
    queryKey: ['photos', query],
    queryFn: () => api.get<PhotoPageDto>('/photos', query),
    placeholderData: keepPreviousData,
    enabled,
  });

export const usePhoto = (id: string) =>
  useQuery({ queryKey: ['photo', id], queryFn: () => api.get<PhotoDto>(`/photos/${id}`) });

export const useMapPhotos = (query: Query = {}) =>
  useQuery({
    queryKey: ['map', query],
    queryFn: () => api.get<MapPhotosDto>('/map/photos', query),
    placeholderData: keepPreviousData,
  });

export const useTimeline = (query: Query) =>
  useInfiniteQuery({
    queryKey: ['timeline', query],
    queryFn: ({ pageParam }) => api.get<TimelineDto>('/timeline', { ...query, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: ({ pagination }) =>
      pagination.page < pagination.pages ? pagination.page + 1 : undefined,
  });

/** Year and month counts for the whole collection, whatever range is on screen. */
export const useTimelineIndex = () =>
  useQuery({
    queryKey: ['timeline-index'],
    queryFn: () => api.get<TimelineDto>('/timeline', { limit: 1 }),
  });

/** Runs a change, then refreshes every view derived from the collection. */
export function useCollectionMutation<Input, Output>(
  mutationFn: (input: Input) => Promise<Output>,
) {
  const client = useQueryClient();
  return useMutation({ mutationFn, onSuccess: () => refreshCollection(client) });
}

export const useUpdateDetails = (id: string) =>
  useCollectionMutation((input: PhotoDetailsInput) => api.patch<PhotoDto>(`/photos/${id}`, input));

export const useUpdateMetadata = (id: string) =>
  useCollectionMutation((input: PhotoMetadataInput) =>
    api.patch<PhotoDto>(`/photos/${id}/metadata`, input),
  );

export const useSetFavourite = () =>
  useCollectionMutation(({ id, isFavourite }: { id: string; isFavourite: boolean }) =>
    api.patch<PhotoDto>(`/photos/${id}/favourite`, { isFavourite }),
  );

export const useDeletePhoto = () =>
  useCollectionMutation((id: string) => api.delete<null>(`/photos/${id}`));
