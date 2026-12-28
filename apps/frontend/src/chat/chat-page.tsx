import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/HStack';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import {
  CHAT_LIMITS,
  type ChatMessage,
  chatReplySchema,
  type ChatRequest,
} from '@open-lang/shared';
import { useMutation } from '@tanstack/react-query';
import { type SyntheticEvent, useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { Page } from '@/layout/page';

const PATH = '/api/chat';

/**
 * Hỏi gia sư: written questions about English, outside a lesson. The exchange
 * lives on this page only and is gone when the page is left.
 */
export function ChatPage() {
  const { authorizedFetch } = useAuth();
  const [messages, setMessages] = useState<readonly ChatMessage[]>([]);
  const [question, setQuestion] = useState('');
  const ask = useMutation({
    mutationFn: async (asked: readonly ChatMessage[]) => {
      // Only the latest of a long exchange is sent.
      const request: ChatRequest = {
        messages: asked.slice(-CHAT_LIMITS.messages),
      };
      const response = await authorizedFetch(PATH, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      });
      if (!response.ok) {
        throw new Error(`${PATH} failed with ${String(response.status)}`);
      }
      return chatReplySchema.parse(await response.json()).reply;
    },
    onSuccess: (reply, asked) => {
      setMessages([...asked, { role: 'tutor', text: reply }]);
      setQuestion('');
    },
  });

  function submit(event: SyntheticEvent): void {
    event.preventDefault();
    const text = question.trim();
    if (text === '' || ask.isPending) return;
    ask.mutate([...messages, { role: 'user', text }]);
  }

  return (
    <Page
      title="Hỏi gia sư"
      intro="Hỏi về ngữ pháp, từ, hay cách nói một câu. Trang này không lưu lại."
      width="narrow"
    >
      {messages.length > 0 && (
        <Stack as="ul" gap={3} aria-label="Trò chuyện">
          {messages.map((message, place) => (
            // The messages only ever grow at the end.
            <li
              className="chat-bubble"
              data-role={message.role}
              key={`${message.role}-${String(place)}`}
            >
              <Text as="p">{`${message.role === 'user' ? 'Bạn' : 'Gia sư'}: ${message.text}`}</Text>
            </li>
          ))}
        </Stack>
      )}
      {ask.isError && (
        <Banner
          status="error"
          role="alert"
          title="Gia sư chưa trả lời được. Hãy thử lại."
        />
      )}
      <form onSubmit={submit}>
        <HStack gap={2} align="end">
          <div className="grow">
            <TextInput
              label="Câu hỏi của bạn"
              width="100%"
              value={question}
              onChange={(typed) => {
                setQuestion(typed.slice(0, CHAT_LIMITS.question));
              }}
            />
          </div>
          <Button
            label="Gửi"
            variant="primary"
            className="fit"
            type="submit"
            isLoading={ask.isPending}
          />
        </HStack>
      </form>
    </Page>
  );
}
