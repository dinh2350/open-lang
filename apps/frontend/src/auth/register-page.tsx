import {
  MINIMUM_PASSWORD_LENGTH,
  registerRequestSchema,
} from '@open-lang/shared';
import { Link } from '@astryxdesign/core/Link';
import { register } from './auth-api';
import { CredentialsForm } from './credentials-form';

export function RegisterPage() {
  return (
    <CredentialsForm
      action="Đăng ký"
      schema={registerRequestSchema}
      send={register}
      passwordAutoComplete="new-password"
      passwordHint={`Ít nhất ${String(MINIMUM_PASSWORD_LENGTH)} ký tự.`}
    >
      Đã có tài khoản? <Link href="/sign-in">Đăng nhập</Link>
    </CredentialsForm>
  );
}
