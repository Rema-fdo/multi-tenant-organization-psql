import { SetMetadata } from '@nestjs/common';

export const RESPONSE_MESSAGE_KEY = 'response_message';

// Lets a handler set the human-readable `message` in the success envelope, e.g.
// @ResponseMessage('Organization created'). Defaults to 'OK' when absent.
export const ResponseMessage = (message: string) =>
  SetMetadata(RESPONSE_MESSAGE_KEY, message);
