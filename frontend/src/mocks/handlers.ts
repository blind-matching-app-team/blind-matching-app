import { passwordResetHandlers } from './passwordReset';
import { profileHandlers } from './profile';
import { preferenceHandlers } from './preferences';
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
  ...preferenceHandlers,
  ...profileHandlers,
  ...passwordResetHandlers,
];
