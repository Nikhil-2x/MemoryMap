import type {
  CreateMemoryInput,
  MemoryDto,
  MemoryPageDto,
  MergeMemoriesInput,
  SuggestionsDto,
  UpdateMemoryInput,
} from '@memorymap/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api, type Query } from '../../services/api';
import { useCollectionMutation } from '../photos/usePhotos';

export const useMemories = (query: Query = {}) =>
  useQuery({
    queryKey: ['memories', query],
    queryFn: () => api.get<MemoryPageDto>('/memories', query),
    placeholderData: keepPreviousData,
  });

/** Enough for filter menus. The Memories page is where longer lists are paged. */
export const useMemoryOptions = () => useMemories({ limit: 100 });

export const useMemory = (id: string) =>
  useQuery({ queryKey: ['memory', id], queryFn: () => api.get<MemoryDto>(`/memories/${id}`) });

export const useSuggestions = (query: Query = {}) =>
  useQuery({
    queryKey: ['suggestions', query],
    queryFn: () => api.get<SuggestionsDto>('/memories/suggestions', query),
    placeholderData: keepPreviousData,
  });

export const useCreateMemory = () =>
  useCollectionMutation((input: CreateMemoryInput) => api.post<MemoryDto>('/memories', input));

export const useUpdateMemory = (id: string) =>
  useCollectionMutation((input: UpdateMemoryInput) =>
    api.patch<MemoryDto>(`/memories/${id}`, input),
  );

export const useDeleteMemory = () =>
  useCollectionMutation((id: string) => api.delete<null>(`/memories/${id}`));

export const useMergeMemories = () =>
  useCollectionMutation((input: MergeMemoriesInput) =>
    api.post<MemoryDto>('/memories/merge', input),
  );
