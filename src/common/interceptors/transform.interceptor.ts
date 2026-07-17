import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { RESPONSE_MESSAGE_KEY } from '../decorators/response-message.decorator';

export interface ApiEnvelope<T> {
  success: true;
  message: string;
  data: T | null;
}

// Wraps every successful controller return value in the project-wide envelope
// { success, message, data }. Handlers keep returning plain objects; the shape
// is applied here in one place. A handler may already return an envelope (for
// example when it wants to control `message` dynamically) — in that case it is
// passed through untouched.
@Injectable()
export class TransformInterceptor<T>
  implements NestInterceptor<T, ApiEnvelope<T>>
{
  constructor(private readonly reflector: Reflector) {}

  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<ApiEnvelope<T>> {
    const message =
      this.reflector.getAllAndOverride<string>(RESPONSE_MESSAGE_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? 'OK';

    return next.handle().pipe(
      map((payload): ApiEnvelope<T> => {
        if (isEnvelope<T>(payload)) {
          return payload;
        }
        return {
          success: true,
          message,
          data: (payload ?? null) as T | null,
        };
      }),
    );
  }
}

function isEnvelope<T>(value: unknown): value is ApiEnvelope<T> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'success' in value &&
    'message' in value &&
    'data' in value
  );
}
