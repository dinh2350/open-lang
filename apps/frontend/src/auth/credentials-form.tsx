import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import type { AuthResponse } from '@open-lang/shared';
import { type ReactNode, type SubmitEvent, useState } from 'react';
import type { z } from 'zod';
import { errorMessage } from './auth-api';
import { SocialButtons } from './social-buttons';
import { useSignInRequest } from './use-sign-in-request';
import { WelcomeCard } from './welcome-card';

interface Credentials {
  readonly email: string;
  readonly password: string;
  readonly inviteCode?: string;
}

interface CredentialsFieldsProps {
  /** The submit button's label. */
  readonly action: string;
  /** The shared schema the backend validates the request with. */
  readonly schema: z.ZodType<Credentials>;
  /** Adds a field for the code that registering takes. */
  readonly asksForInviteCode?: boolean;
  readonly send: (credentials: Credentials) => Promise<AuthResponse>;
  readonly passwordAutoComplete: 'current-password' | 'new-password';
  readonly passwordHint?: string;
  /** An error to show until the person submits the form, such as why they were signed out. */
  readonly initialError?: string | null;
  readonly initialEmail?: string;
}

interface CredentialsFormProps extends CredentialsFieldsProps {
  /** A link to the other way in. */
  readonly children: ReactNode;
}

/**
 * The sign-in or register page: the form under a heading that says the same
 * as its button, and the ways in without a password.
 */
export function CredentialsForm({ children, ...fields }: CredentialsFormProps) {
  return (
    <WelcomeCard title={fields.action}>
      <CredentialsFields {...fields} />
      <SocialButtons />
      <Text as="p" color="secondary">
        {children}
      </Text>
    </WelcomeCard>
  );
}

/**
 * An email and password form that signs the User in and takes them to the
 * Conversation page. It checks the credentials against the backend's own
 * schema first, so a mistake costs none of the rate-limited attempts.
 */
export function CredentialsFields({
  action,
  schema,
  send,
  passwordAutoComplete,
  passwordHint,
  asksForInviteCode = false,
  initialError = null,
  initialEmail = '',
}: CredentialsFieldsProps) {
  const [invalidCredentials, setInvalidCredentials] = useState<string | null>(
    null,
  );
  const request = useSignInRequest(send);
  const [email, setEmail] = useState(initialEmail);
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
        {error !== null && <Banner status="error" role="alert" title={error} />}
        <Button
          label={action}
          type="submit"
          variant="primary"
          isDisabled={request.isPending}
        />
      </Stack>
    </form>
  );
}
