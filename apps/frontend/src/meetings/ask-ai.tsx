import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Spinner } from '@astryxdesign/core/Spinner';
import { MEETING_LIMITS } from '@open-lang/shared';
import { useMutation } from '@tanstack/react-query';
import { type SyntheticEvent, useState } from 'react';
import { useStickToBottom } from '@/conversation/use-stick-to-bottom';
import { CopyButton } from './copy-button';
import { useMeetingsApi } from './use-meetings-api';
import './ask-ai.css';

interface Answer {
  readonly id: number;
  readonly question: string;
  readonly answer: string;
}

/**
 * A question to the AI that heard the Meeting, always at hand: during it and
 * after it. What it answers opens above the field, and can be put away.
 */
export function AskAi({
  meetingId,
  suggestions,
  onBeforeAsk,
}: {
  readonly meetingId: string;
  /** What one most likely wants to know now, a press away. */
  readonly suggestions: readonly string[];
  /** Brings the backend up to what was said until now. */
  readonly onBeforeAsk?: () => Promise<void>;
}) {
  const { api } = useMeetingsApi();
  const [question, setQuestion] = useState('');
  const [answers, setAnswers] = useState<readonly Answer[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const ask = useMutation({
    mutationFn: async (asked: string) => {
      // What is not saved yet is missing from the answer, but not all of it.
      await onBeforeAsk?.().catch(() => undefined);
      return api.ask(meetingId, asked);
    },
    onMutate: () => {
      setIsOpen(true);
    },
    onSuccess: (answer, asked) => {
      setAnswers((others) => [
        ...others,
        { id: others.length, question: asked, answer },
      ]);
    },
  });
  const { ref } = useStickToBottom(
    `${String(answers.length)} ${ask.status}`,
    isOpen,
  );
  function submit(event: SyntheticEvent): void {
    event.preventDefault();
    const asked = question.trim();
    if (asked === '' || ask.isPending) return;
    ask.mutate(asked, {
      onSuccess: () => {
        setQuestion('');
      },
    });
  }
  return (
    <section className="ask-ai" aria-label="Hỏi AI">
      <div className="ask-sheet" hidden={!isOpen}>
        <div className="ask-sheet-head">
          <strong>AI trả lời</strong>
          <Button
            label="Đóng"
            variant="ghost"
            size="sm"
            onClick={() => {
              setIsOpen(false);
            }}
          />
        </div>
        <div className="ask-answers" role="log" ref={ref}>
          {answers.map(({ id, question: asked, answer }) => (
            <div key={id} className="ask-answer">
              <strong>{asked}</strong>
              <p>{answer}</p>
              <CopyButton label="Chép" size="sm" text={answer} />
            </div>
          ))}
          {ask.isPending && (
            <div className="ask-answer">
              <strong>{ask.variables}</strong>
              <span className="ask-thinking">
                <Spinner size="sm" />
                Đang đọc lại cuộc họp…
              </span>
            </div>
          )}
          {ask.isError && (
            <Banner
              status="error"
              role="alert"
              title="Chưa trả lời được. Hãy hỏi lại."
            />
          )}
        </div>
      </div>
      <div className="ask-suggestions">
        {answers.length > 0 && !isOpen && (
          <button
            type="button"
            onClick={() => {
              setIsOpen(true);
            }}
          >
            Xem câu trả lời
          </button>
        )}
        {suggestions.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            disabled={ask.isPending}
            onClick={() => {
              ask.mutate(suggestion);
            }}
          >
            {suggestion}
          </button>
        ))}
      </div>
      <form className="ask-form" onSubmit={submit}>
        <input
          aria-label="Hỏi AI về cuộc họp"
          placeholder="Hỏi AI về cuộc họp…"
          autoComplete="off"
          enterKeyHint="send"
          maxLength={MEETING_LIMITS.question}
          value={question}
          onChange={({ target }) => {
            setQuestion(target.value);
          }}
        />
        <Button
          label="Hỏi"
          variant="primary"
          type="submit"
          isDisabled={question.trim() === '' || ask.isPending}
        />
      </form>
    </section>
  );
}
