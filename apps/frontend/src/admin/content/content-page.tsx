import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { useState } from 'react';
import { useParams } from 'react-router';
import { Page } from '@/layout/page';
import { ContentTree } from './content-tree';
import { ImportPanel } from './import-panel';
import { placeOfTopic } from './part';
import { PartForm } from './part-form';
import { TopicPanel } from './topic-panel';
import { failureText, useContent } from './use-content';
import './content.css';

/**
 * The admin Content page: every path, stage and topic, and the lessons of the
 * topic that is open. A narrow window shows one of the two at a time.
 */
export function ContentPage() {
  const { topicId } = useParams();
  const content = useContent();
  const [isImporting, setIsImporting] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const paths = content.data?.paths ?? [];
  const open = placeOfTopic(paths, topicId);
  return (
    <Page
      title="Nội dung"
      intro="Lộ trình, chặng, chủ đề và bài học. Người học chỉ thấy bài đã xuất bản."
    >
      <HStack gap={2} wrap="wrap">
        <Button
          label="Nhập bài từ file"
          onClick={() => {
            setIsImporting(true);
          }}
        />
        <Button
          label="Thêm lộ trình"
          onClick={() => {
            setIsAdding(true);
          }}
        />
      </HStack>
      {isImporting && (
        <ImportPanel
          onClose={() => {
            setIsImporting(false);
          }}
        />
      )}
      {isAdding && (
        <PartForm
          target={{ level: 'path', parentId: '' }}
          onClose={() => {
            setIsAdding(false);
          }}
        />
      )}
      {content.isPending && (
        <div role="status">
          <Text as="p" color="secondary">
            Đang tải nội dung…
          </Text>
        </div>
      )}
      {content.error !== null && (
        <Banner
          status="error"
          role="alert"
          title={failureText(content.error)}
          endContent={
            <Button
              label="Thử lại"
              size="sm"
              onClick={() => void content.refetch()}
            />
          }
        />
      )}
      {content.data !== undefined && (
        <div className="content-columns" data-open={topicId !== undefined}>
          <div className="content-tree">
            {paths.length === 0 ? (
              <Text as="p">
                Chưa có bài nào. Nhập file bài học, hoặc thêm lộ trình đầu tiên.
              </Text>
            ) : (
              <ContentTree paths={paths} topicId={topicId} />
            )}
          </div>
          {topicId === undefined ? (
            paths.length > 0 && (
              <Text as="p" color="secondary" className="content-hint">
                Mở một chủ đề để xem và sửa bài của nó.
              </Text>
            )
          ) : (
            <TopicPanel
              key={topicId}
              topicId={topicId}
              place={open ? `${open.path.title} › ${open.stage.title}` : ''}
            />
          )}
        </div>
      )}
    </Page>
  );
}
