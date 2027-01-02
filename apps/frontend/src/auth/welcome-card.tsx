import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { Link } from '@astryxdesign/core/Link';
import { Stack } from '@astryxdesign/core/Stack';
import { CHARACTERS } from '@open-lang/shared';
import type { ReactNode } from 'react';
import { portraitOf } from '@/avatar/look';
import './welcome-card.css';

/** The page of someone who is not signed in: a card, and what the app is for. */
export function WelcomeCard({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <main className="welcome">
      <Welcome />
      <Card width="100%" maxWidth={384} padding={6}>
        <Stack gap={6}>
          <Heading level={1}>{title}</Heading>
          {children}
          <Link href="/privacy">Quyền riêng tư</Link>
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
