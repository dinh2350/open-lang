import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/HStack';
import { Page } from './page';

/** What an address the app does not have shows. */
export function NotFoundPage() {
  return (
    <Page
      title="Không có trang này"
      intro="Địa chỉ có thể đã gõ sai, hoặc trang đã chuyển đi."
      width="narrow"
    >
      <HStack>
        <Button label="Về trang Học" variant="primary" size="lg" href="/" />
      </HStack>
    </Page>
  );
}
