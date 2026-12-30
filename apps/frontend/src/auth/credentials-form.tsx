import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Heading } from '@astryxdesign/core/Heading';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { type AuthResponse, CHARACTERS } from '@open-lang/shared';
import { useMutation } from '@tanstack/react-query';
import { type ReactNode, type SubmitEvent, useState } from 'react';
import { useNavigate } from 'react-router';
import type { z } from 'zod';
import { BackendRefusal } from './auth-api';
import { portraitOf } from '@/avatar/look';
import { useAuth } from './auth-context';
import './credentials-form.css';

interface Credentials {
  readonly email: string;
  readonly password: string;
  readonly inviteCode?: string;
}

interface CredentialsFormProps {
  /** The page heading, which is also the submit button's label. */
  readonly action: 'Đăng nhập' | 'Đăng ký';
  /** The shared schema the backend validates the request with. */
  readonly schema: z.ZodType<Credentials>;
  /** Adds a field for the code that registering takes. */
  readonly asksForInviteCode?: boolean;
  readonly send: (credentials: Credentials) => Promise<AuthResponse>;
  readonly passwordAutoComplete: 'current-password' | 'new-password';
  readonly passwordHint?: string;
  /** An error to show until the person submits the form, such as why they were signed out. */
  readonly initialError?: string | null;
  /** A link to the other way in. */
  readonly children: ReactNode;
}

function errorMessage(error: Error): string {
  return error instanceof BackendRefusal
    ? error.message
    : 'Có lỗi xảy ra. Hãy thử lại.';
}

/**
 * An email and password form that signs the User in and takes them to the
 * Conversation page. It checks the credentials against the backend's own
 * schema first, so a mistake costs none of the rate-limited attempts.
 */
export function CredentialsForm({
  action,
  schema,
  send,
  passwordAutoComplete,
  passwordHint,
  asksForInviteCode = false,
  initialError = null,
  children,
}: CredentialsFormProps) {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [invalidCredentials, setInvalidCredentials] = useState<string | null>(
    null,
  );
  const request = useMutation({
    mutationFn: send,
    onSuccess: (response) => {
      signIn(response);
      void navigate('/', { replace: true });
    },
  });
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const credentials = schema.safeParse({
      email,
      password,
      ...(asksForInviteCode && { inviteCode }),
    });
    if (!credentials.success) {
      setInvalidCredentials(
        credentials.error.issues.map((issue) => issue.message).join(' '),
      );
      return;
    }
    setInvalidCredentials(null);
    request.mutate(credentials.data);
  }

  const error =
    invalidCredentials ??
    (request.error === null ? null : errorMessage(request.error)) ??
    (request.isIdle ? initialError : null);

  return (
    <main className="welcome">
      <Welcome />
      <Card width="100%" maxWidth={384} padding={6}>
        <Stack gap={6}>
          <Heading level={1}>{action}</Heading>
          <form noValidate onSubmit={submit}>
            <Stack gap={4}>
              <FormLayout defaultOptionality="required">
                <TextInput
                  label="Email"
                  htmlName="email"
                  type="email"
                  autoComplete="email"
                  isRequired
                  value={email}
                  onChange={setEmail}
                />
                <TextInput
                  label="Mật khẩu"
                  htmlName="password"
                  type="password"
                  autoComplete={passwordAutoComplete}
                  isRequired
                  description={passwordHint}
                  value={password}
                  onChange={setPassword}
                />
                {asksForInviteCode && (
                  <TextInput
                    label="Mã mời"
                    htmlName="inviteCode"
                    autoComplete="off"
                    isRequired
                    description="Mã bạn nhận được từ người mời."
                    value={inviteCode}
                    onChange={setInviteCode}
                  />
                )}
              </FormLayout>
              {error !== null && (
                <Banner status="error" role="alert" title={error} />
              )}
              <Button
                label={action}
                type="submit"
                variant="primary"
                isDisabled={request.isPending}
              />
            </Stack>
          </form>
          <Text as="p" color="secondary">
            {children}
          </Text>
        </Stack>
      </Card>
    </main>
  );
}

/** What the app is for, beside the form on a wide window. */
function Welcome() {
  return (
    <div className="welcome-words">
      <p className="welcome-title">Nói tiếng Anh mỗi ngày với gia sư AI</p>
      <p>
        Bài ngắn theo việc bạn gặp ở chỗ làm. Nói sai cũng không sao, gia sư ghi
        lại để bạn xem sau.
      </p>
      <div className="welcome-faces">
        {CHARACTERS.slice(0, 5).map(({ id }) => (
          <img key={id} src={portraitOf(id)} alt="" />
        ))}
      </div>
    </div>
  );
}
