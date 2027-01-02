import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Link } from '@astryxdesign/core/Link';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import {
  type PendingIdentity,
  signInRequestSchema,
  SOCIAL_PROVIDERS,
  socialRegisterRequestSchema,
} from '@open-lang/shared';
import { useQuery } from '@tanstack/react-query';
import { type SubmitEvent, useState } from 'react';
import { errorMessage } from './auth-api';
import { CredentialsFields } from './credentials-form';
import {
  fetchPendingIdentity,
  linkIdentity,
  PROVIDER_NAMES,
  registerIdentity,
} from './social-api';
import { SocialButton } from './social-buttons';
import { useSignInRequest } from './use-sign-in-request';
import { WelcomeCard } from './welcome-card';

interface FinishSignInPageProps {
  /** Whether registering takes an invite code. */
  readonly isInviteRequired: boolean;
}

/**
 * Where a person from Google or Facebook lands when they have something left to
 * do: link the account they have, or give an email or an invite code.
 */
export function FinishSignInPage({ isInviteRequired }: FinishSignInPageProps) {
  const { data: identity, error } = useQuery({
    queryKey: ['pending-identity'],
    queryFn: fetchPendingIdentity,
    retry: false,
    // The next person in this browser is somebody else.
    gcTime: 0,
  });
  return (
    <WelcomeCard title="Hoàn tất đăng nhập">
      {error !== null && (
        <>
          <Banner status="error" role="alert" title={errorMessage(error)} />
          <Link href="/sign-in">Đăng nhập</Link>
        </>
      )}
      {identity !== undefined && (
        <NextStep identity={identity} isInviteRequired={isInviteRequired} />
      )}
    </WelcomeCard>
  );
}

function NextStep({
  identity,
  isInviteRequired,
}: FinishSignInPageProps & { readonly identity: PendingIdentity }) {
  const { email, provider, waysIn } = identity;
  const [hasAccount, setHasAccount] = useState(waysIn.includes('password'));
  if (hasAccount) {
    return (
      <>
        <Text as="p">
          {waysIn.length > 0 && 'Email này đã có tài khoản. '}
          Nhập mật khẩu Open Lang của bạn một lần để liên kết với{' '}
          {PROVIDER_NAMES[provider]}.
        </Text>
        <CredentialsFields
          action="Liên kết"
          schema={signInRequestSchema}
          send={linkIdentity}
          passwordAutoComplete="current-password"
          initialEmail={email ?? ''}
        />
      </>
    );
  }
  const others = SOCIAL_PROVIDERS.filter((name) => waysIn.includes(name));
  if (others.length > 0) {
    const names = others.map((name) => PROVIDER_NAMES[name]).join(' hoặc ');
    return (
      <>
        <Text as="p">
          {`Email này đã có tài khoản, đăng nhập bằng ${names}.`}
        </Text>
        {others.map((name) => (
          <SocialButton key={name} provider={name} />
        ))}
      </>
    );
  }
  return (
    <>
      <RegisterForm email={email} isInviteRequired={isInviteRequired} />
      <Button
        label="Tôi đã có tài khoản"
        variant="ghost"
        onClick={() => {
          setHasAccount(true);
        }}
      />
    </>
  );
}

function RegisterForm({
  email: vouchedEmail,
  isInviteRequired,
}: FinishSignInPageProps & { readonly email: string | null }) {
  const [email, setEmail] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const request = useSignInRequest(registerIdentity);

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const body = socialRegisterRequestSchema.safeParse({
      ...(vouchedEmail === null && { email }),
      ...(isInviteRequired && { inviteCode }),
    });
    if (!body.success) {
      setProblem(body.error.issues.map(({ message }) => message).join(' '));
      return;
    }
    if (isInviteRequired && body.data.inviteCode === '') {
      setProblem('Hãy nhập mã mời.');
      return;
    }
    setProblem(null);
    request.mutate(body.data);
  }

  const error =
    problem ?? (request.error === null ? null : errorMessage(request.error));
  return (
    <form noValidate onSubmit={submit}>
      <Stack gap={4}>
        {vouchedEmail !== null && (
          <Text as="p">
            Tạo tài khoản mới với email <strong>{vouchedEmail}</strong>
          </Text>
        )}
        <FormLayout defaultOptionality="required">
          {vouchedEmail === null && (
            <TextInput
              label="Email"
              htmlName="email"
              type="email"
              autoComplete="email"
              isRequired
              value={email}
              onChange={setEmail}
            />
          )}
          {isInviteRequired && (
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
          label="Tạo tài khoản"
          type="submit"
          variant="primary"
          isDisabled={request.isPending}
        />
      </Stack>
    </form>
  );
}
