import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Room } from 'livekit-client';
import { useState } from 'react';
import { Route, Routes, useNavigate, useSearchParams } from 'react-router';
import { AdminNav } from './admin/admin-nav';
import { ContentPage } from './admin/content/content-page';
import { RequireAdmin } from './admin/require-admin';
import { UsersPage } from './admin/users-page';
import { AppHeader } from './app-header';
import { AuthProvider } from './auth/auth-context';
import { FinishSignInPage } from './auth/finish-sign-in-page';
import { RegisterPage } from './auth/register-page';
import { RequireSignedIn } from './auth/require-signed-in';
import { SignInPage } from './auth/sign-in-page';
import { ChatPage } from './chat/chat-page';
import { ConversationPage } from './conversation/conversation-page';
import { AppNav } from './conversations/app-nav';
import { HistoryPage } from './conversations/history-page';
import { ReportPage } from './conversations/report-page';
import { NotFoundPage } from './layout/not-found-page';
import { DictationPage } from './lessons/dictation-page';
import { ExtraPathPage, PathPage } from './lessons/path-page';
import { QuizPage } from './lessons/quiz-page';
import { useChosenLesson } from './lessons/use-chosen-lesson';
import { MeetingPage } from './meetings/meeting-page';
import { MeetingsPage } from './meetings/meetings-page';
import { PrivacyPage } from './privacy/privacy-page';
import { ProgressPage } from './progress/progress-page';
import { ThemeModeProvider } from './theme/theme-mode-provider';
import { TopicWordsPage, WordsPage } from './words/words-page';
import './app.css';

interface ConversationRouteProps {
  /** The LiveKit Room the Conversation page connects through. */
  readonly room: Room;
  /** How long a Conversation waits for the Agent to join. */
  readonly agentJoinTimeoutMilliseconds: number;
}

interface AppProps extends ConversationRouteProps {
  /** Whether registering takes an invite code. */
  readonly isInviteRequired: boolean;
  /** Where people write to about their data. */
  readonly contactEmail: string | undefined;
}

/** The Conversation page, for the lesson of the path the address names. */
function ConversationRoute({
  room,
  agentJoinTimeoutMilliseconds,
}: ConversationRouteProps) {
  const navigate = useNavigate();
  const [query] = useSearchParams();
  const { lesson, isLoading } = useChosenLesson(query.get('lesson'));
  return (
    <ConversationPage
      room={room}
      agentJoinTimeoutMilliseconds={agentJoinTimeoutMilliseconds}
      lesson={
        lesson && { ...lesson, onlyMissing: query.get('only') === 'missing' }
      }
      isLessonLoading={isLoading}
      onEnded={(roomName) => {
        void navigate(`/conversations/${roomName}`);
      }}
    />
  );
}

/** Every page of the app, inside the router that `main.tsx` or a test provides. */
export function App({
  room,
  agentJoinTimeoutMilliseconds,
  isInviteRequired,
  contactEmail,
}: AppProps) {
  const [queryClient] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeModeProvider>
        <AuthProvider>
          <div className="app-frame">
            <AppHeader>
              <AppNav />
              <AdminNav />
            </AppHeader>
            <div className="app-page">
              <Routes>
                <Route path="/sign-in" element={<SignInPage />} />
                <Route
                  path="/register"
                  element={<RegisterPage isInviteRequired={isInviteRequired} />}
                />
                <Route
                  path="/finish-sign-in"
                  element={
                    <FinishSignInPage isInviteRequired={isInviteRequired} />
                  }
                />
                <Route
                  path="/privacy"
                  element={<PrivacyPage contactEmail={contactEmail} />}
                />
                <Route element={<RequireSignedIn />}>
                  <Route
                    path="/"
                    element={
                      <ConversationRoute
                        room={room}
                        agentJoinTimeoutMilliseconds={
                          agentJoinTimeoutMilliseconds
                        }
                      />
                    }
                  />
                  <Route path="/conversations" element={<HistoryPage />} />
                  <Route path="/progress" element={<ProgressPage />} />
                  <Route path="/lessons" element={<PathPage />} />
                  <Route path="/lessons/:slug" element={<ExtraPathPage />} />
                  <Route path="/quiz" element={<QuizPage />} />
                  <Route path="/listening" element={<DictationPage />} />
                  <Route path="/words" element={<WordsPage />} />
                  <Route path="/words/:topicId" element={<TopicWordsPage />} />
                  <Route
                    path="/interpret"
                    element={<MeetingsPage kind="interpret" />}
                  />
                  <Route
                    path="/meetings"
                    element={<MeetingsPage kind="notes" />}
                  />
                  <Route path="/interpret/:id" element={<MeetingPage />} />
                  <Route path="/meetings/:id" element={<MeetingPage />} />
                  <Route path="/chat" element={<ChatPage />} />
                  <Route
                    path="/conversations/:roomName"
                    element={<ReportPage />}
                  />
                  <Route element={<RequireAdmin />}>
                    <Route path="/admin/content" element={<ContentPage />} />
                    <Route
                      path="/admin/content/:topicId"
                      element={<ContentPage />}
                    />
                    <Route path="/admin/users" element={<UsersPage />} />
                  </Route>
                </Route>
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </div>
          </div>
        </AuthProvider>
      </ThemeModeProvider>
    </QueryClientProvider>
  );
}
