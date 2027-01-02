import type { AuthResponse } from '@open-lang/shared';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { useAuth } from './auth-context';

/**
 * A request that signs the User in when it succeeds, and takes them to the
 * Conversation page.
 */
export function useSignInRequest<Body>(
  send: (body: Body) => Promise<AuthResponse>,
) {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: send,
    onSuccess: (response) => {
      signIn(response);
      void navigate('/', { replace: true });
    },
  });
}
