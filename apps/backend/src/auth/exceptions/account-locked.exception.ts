import { ACCOUNT_LOCKED } from '@open-lang/shared';
import { ForbiddenException } from '@nestjs/common';

/**
 * The `403` a Locked User gets. Its `errorCode` tells the frontend to show
 * the account locked message, unlike other `403`s.
 */
export class AccountLockedException extends ForbiddenException {
  constructor() {
    super('Tài khoản của bạn đang bị khoá. Hãy nhờ Admin mở khoá.', {
      errorCode: ACCOUNT_LOCKED,
    });
  }
}
