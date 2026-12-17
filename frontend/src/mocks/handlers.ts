import { passwordResetHandlers } from './passwordReset';
import { adminHandlers } from './admin';
import { identityHandlers } from './identity';
import { photoVerificationHandlers } from './photoVerification';
import { paymentHandlers } from './payments';
import { accountHandlers } from './account';

export const handlers = [
  ...adminHandlers,
  ...identityHandlers,
  ...photoVerificationHandlers,
  ...paymentHandlers,
  ...accountHandlers,
  ...passwordResetHandlers,
];
