import {
  MINIMUM_PASSWORD_LENGTH,
  registerRequestSchema,
} from '@open-lang/shared';
import { Link } from '@astryxdesign/core/Link';
import { z } from 'zod';
import { register } from './auth-api';
import { CredentialsForm } from './credentials-form';

/** For a backend with an INVITE_CODE, which decides whether the code is right. */
const invitedRequestSchema = registerRequestSchema.extend({
  inviteCode: z.string().trim().min(1, { error: 'Hãy nhập mã mời.' }),
});

interface RegisterPageProps {
  readonly isInviteRequired: boolean;
}

export function RegisterPage({ isInviteRequired }: RegisterPageProps) {
  return (
    <CredentialsForm
      action="Đăng ký"
      schema={isInviteRequired ? invitedRequestSchema : registerRequestSchema}
      asksForInviteCode={isInviteRequired}
      send={register}
      passwordAutoComplete="new-password"
      passwordHint={`Ít nhất ${String(MINIMUM_PASSWORD_LENGTH)} ký tự.`}
    >
      Đã có tài khoản? <Link href="/sign-in">Đăng nhập</Link>
    </CredentialsForm>
  );
}
