import { MutationCache, QueryCache, QueryClient, type Query } from '@tanstack/react-query';
import { ApiError } from './api';

export const SESSION_KEY = ['session'] as const;

export function createQueryClient(): QueryClient {
  /** An expired session sends the user to the sign-in page from anywhere. */
  const onError = (error: Error) => {
    if (error instanceof ApiError && error.code === 'UNAUTHENTICATED') {
      client.setQueryData(SESSION_KEY, null);
    }
  };
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Client errors will not fix themselves; only retry server and network faults.
        retry: (count, error) =>
          count < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
      },
    },
  });
  return client;
}

const isCollectionQuery = (query: Query) => query.queryKey[0] !== SESSION_KEY[0];

/** Photographs feed the map, timeline, memories and analytics, so refresh them together. */
export const refreshCollection = (client: QueryClient) =>
  client.invalidateQueries({ predicate: isCollectionQuery });

/**
 * Drops cached photographs so one account never sees another's. The session
 * entry stays, because removing it would detach the components watching it.
 */
export const forgetCollection = (client: QueryClient) =>
  client.removeQueries({ predicate: isCollectionQuery });
