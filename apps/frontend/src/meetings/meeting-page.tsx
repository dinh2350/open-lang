import { Banner } from '@astryxdesign/core/Banner';
import { Link } from '@astryxdesign/core/Link';
import { Text } from '@astryxdesign/core/Text';
import type { MeetingDetail } from '@open-lang/shared';
import { type Query, useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { Page } from '@/layout/page';
import { InterpretRoom } from './interpret-room';
import { MeetingNotes } from './meeting-notes';
import { MeetingRoom } from './meeting-room';
import { MeetingNotFoundError } from './meetings-api';
import { useMeetingsApi } from './use-meetings-api';

/** How often the Meeting is looked at again while its minutes are written. */
const POLL_MILLISECONDS = 2000;

/** Where each kind of Meeting is held. */
const ROOMS = { interpret: InterpretRoom, notes: MeetingRoom };

function pollWhileWriting(query: Query<MeetingDetail>): number | false {
  return query.state.data?.minutesStatus === 'generating'
    ? POLL_MILLISECONDS
    : false;
}

/** One Meeting: the room while it goes on, its minutes once it has ended. */
export function MeetingPage() {
  const { id = '' } = useParams();
  const { api, keyOf } = useMeetingsApi();
  const meeting = useQuery({
    queryKey: keyOf(id),
    queryFn: () => api.get(id),
    refetchInterval: pollWhileWriting,
    // The room holds what is newer than the backend has.
    refetchOnWindowFocus: false,
    retry: false,
  });

  if (meeting.data !== undefined) {
    const Shown =
      meeting.data.endedAt !== null ? MeetingNotes : ROOMS[meeting.data.kind];
    return <Shown key={id} meeting={meeting.data} />;
  }
  return (
    <Page title="Cuộc họp" width="narrow">
      {meeting.error === null ? (
        <div role="status">
          <Text as="p" color="secondary">
            Đang tải cuộc họp…
          </Text>
        </div>
      ) : (
        <>
          <Banner
            status="error"
            role="alert"
            title={
              meeting.error instanceof MeetingNotFoundError
                ? 'Không có cuộc họp này.'
                : 'Không tải được cuộc họp. Hãy thử lại sau.'
            }
          />
          <Link href="/meetings">Về danh sách cuộc họp</Link>
        </>
      )}
    </Page>
  );
}
