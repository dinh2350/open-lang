import { useMemo } from 'react';
import { useAuth } from '@/auth/auth-context';
import { meetingsApi } from './meetings-api';

/** The Meetings of the signed-in User, and the keys their data is kept under. */
export function useMeetingsApi() {
  const { user, authorizedFetch } = useAuth();
  const userId = user?.id;
  return useMemo(
    () => ({
      api: meetingsApi(authorizedFetch),
      // The key names the User, so a User who signs in on this tab never
      // meets what another User loaded here.
      listKey: ['meeting-lists', userId] as const,
      keyOf: (id: string) => ['meetings', userId, id] as const,
    }),
    [authorizedFetch, userId],
  );
}
