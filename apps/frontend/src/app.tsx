import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Room } from 'livekit-client';
import { useState } from 'react';
import { Route, Routes, useNavigate } from 'react-router';
import { AdminNav } from './admin/admin-nav';
import { RequireAdmin } from './admin/require-admin';
import { UsersPage } from './admin/users-page';
import { AppHeader } from './app-header';
import { AuthProvider } from './auth/auth-context';
import { RegisterPage } from './auth/register-page';
import { RequireSignedIn } from './auth/require-signed-in';
import { SignInPage } from './auth/sign-in-page';
import { ConversationPage } from './conversation/conversation-page';
import { AppNav } from './conversations/app-nav';
import { HistoryPage } from './conversations/history-page';
import { ReportPage } from './conversations/report-page';
import { ProgressPage } from './progress/progress-page';
import { ThemeModeProvider } from './theme/theme-mode-provider';
import './app.css';

interface AppProps {
  /** The LiveKit Room the Conversation page connects through. */
  readonly room: Room;
  /** How long a Conversation waits for the Agent to join. */
  readonly agentJoinTimeoutMilliseconds: number;
}

/** Every page of the app, inside the router that `main.tsx` or a test provides. */
export function App({ room, agentJoinTimeoutMilliseconds }: AppProps) {
  const [queryClient] = useState(() => new QueryClient());
  const navigate = useNavigate();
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
                <Route path="/register" element={<RegisterPage />} />
                <Route element={<RequireSignedIn />}>
                  <Route
                    path="/"
                    element={
                      <ConversationPage
                        room={room}
                        agentJoinTimeoutMilliseconds={
                          agentJoinTimeoutMilliseconds
                        }
                        onEnded={(roomName) => {
                          void navigate(`/conversations/${roomName}`);
                        }}
                      />
                    }
                  />
                  <Route path="/conversations" element={<HistoryPage />} />
                  <Route path="/progress" element={<ProgressPage />} />
                  <Route
                    path="/conversations/:roomName"
                    element={<ReportPage />}
                  />
                  <Route element={<RequireAdmin />}>
                    <Route path="/admin/users" element={<UsersPage />} />
                  </Route>
                </Route>
              </Routes>
            </div>
          </div>
        </AuthProvider>
      </ThemeModeProvider>
    </QueryClientProvider>
  );
}
