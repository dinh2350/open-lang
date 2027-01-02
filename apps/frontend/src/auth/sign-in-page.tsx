import {
  signInRequestSchema,
  type SocialSignInError,
  socialSignInErrorSchema,
} from '@open-lang/shared';
import { Link } from '@astryxdesign/core/Link';
import { useSearchParams } from 'react-router';
import { signIn } from './auth-api';
import { useAuth } from './auth-context';
import { CredentialsForm } from './credentials-form';

const SOCIAL_ERRORS: Readonly<Record<SocialSignInError, string>> = {
  cancelled: 'Bạn đã huỷ đăng nhập.',
  failed: 'Không đăng nhập được. Hãy thử lại.',
  locked: 'Tài khoản của bạn đang bị khoá. Hãy nhờ Admin mở khoá.',
};

/** Why Google or Facebook sent the person back, from the page's address. */
function useSocialError(): string | null {
  const [query] = useSearchParams();
  const error = socialSignInErrorSchema.safeParse(query.get('error'));
  return error.success ? SOCIAL_ERRORS[error.data] : null;
}

/**
 * Signs a User in. A User whom the backend signed out because they were
 * locked lands here and sees the account locked message.
 */
export function SignInPage() {
  const { accountLockedMessage } = useAuth();
  const socialError = useSocialError();
  return (
    <CredentialsForm
      action="Đăng nhập"
      schema={signInRequestSchema}
      send={signIn}
      passwordAutoComplete="current-password"
      initialError={accountLockedMessage ?? socialError}
    >
      Chưa có tài khoản? <Link href="/register">Đăng ký</Link>
    </CredentialsForm>
  );
}
