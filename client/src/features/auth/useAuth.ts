import type { LoginInput, RegisterInput, UserDto } from '@memorymap/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '../../services/api';
import { forgetCollection, SESSION_KEY } from '../../services/queryClient';

interface Session {
  user: UserDto;
}

async function fetchSession(): Promise<UserDto | null> {
  try {
    return (await api.get<Session>('/auth/me')).user;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

/** `data` is undefined while loading, null when signed out. */
export const useSession = () =>
  useQuery({ queryKey: SESSION_KEY, queryFn: fetchSession, staleTime: 5 * 60_000 });

function useStartSession<Input>(path: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: Input) => api.post<Session>(path, input),
    onSuccess: ({ user }) => {
      forgetCollection(client);
      client.setQueryData(SESSION_KEY, user);
    },
  });
}

export const useLogin = () => useStartSession<LoginInput>('/auth/login');
export const useRegister = () => useStartSession<RegisterInput>('/auth/register');

export function useLogout() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api.post('/auth/logout'),
    onSuccess: () => {
      client.setQueryData(SESSION_KEY, null);
      forgetCollection(client);
    },
  });
}

export function useSetRetainGps() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (retainGps: boolean) => api.patch<Session>('/auth/me', { retainGps }),
    onSuccess: ({ user }) => client.setQueryData(SESSION_KEY, user),
  });
}
