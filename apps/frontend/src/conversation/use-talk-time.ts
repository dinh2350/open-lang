import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { fetchTalkTime } from './talk-time-api';

/** How long before the end of the talk time a lesson says so. */
const NOTICE_SECONDS = 60;

/**
 * The seconds the Member may still talk with the tutor today: null for no
 * limit, or while it is not known. The backend refuses in any case, so a
 * lesson can be started without knowing.
 */
export function useTalkTime(): number | null {
  const { user, authorizedFetch } = useAuth();
  const talkTime = useQuery({
    queryKey: ['talk-time', user?.id],
    queryFn: () => fetchTalkTime(authorizedFetch),
    retry: false,
  });
  return talkTime.data?.leftSeconds ?? null;
}

/**
 * Whether the talk time of the day ends within a minute, in the lesson of the
 * room; null before it is joined. It is asked for once, as the lesson begins,
 * and counted from there. The Agent ends the lesson, not this.
 */
export function useIsTalkTimeEnding(roomName: string | null): boolean {
  const { user, authorizedFetch } = useAuth();
  const talkTime = useQuery({
    queryKey: ['talk-time', user?.id, roomName],
    queryFn: () => fetchTalkTime(authorizedFetch),
    enabled: roomName !== null,
    staleTime: Infinity,
    retry: false,
  });
  const leftSeconds = talkTime.data?.leftSeconds ?? null;
  const [isEnding, setIsEnding] = useState(false);
  useEffect(() => {
    if (leftSeconds === null) return;
    const timer = setTimeout(
      () => {
        setIsEnding(true);
      },
      Math.max(0, leftSeconds - NOTICE_SECONDS) * 1000,
    );
    return () => {
      clearTimeout(timer);
    };
  }, [leftSeconds]);
  return isEnding;
}
