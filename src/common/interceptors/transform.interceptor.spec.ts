import { ExecutionContext, CallHandler } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { of, lastValueFrom } from 'rxjs';
import { TransformInterceptor } from './transform.interceptor';

function contextStub(): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
  } as unknown as ExecutionContext;
}

function handlerStub<T>(value: T): CallHandler<T> {
  return { handle: () => of(value) };
}

describe('TransformInterceptor', () => {
  it('wraps a plain payload in the success envelope with the default message', async () => {
    const reflector = { getAllAndOverride: () => undefined } as unknown as Reflector;
    const interceptor = new TransformInterceptor(reflector);

    const result = await lastValueFrom(
      interceptor.intercept(contextStub(), handlerStub({ id: 1 })),
    );

    expect(result).toEqual({ success: true, message: 'OK', data: { id: 1 } });
  });

  it('uses the @ResponseMessage value when present', async () => {
    const reflector = {
      getAllAndOverride: () => 'Created',
    } as unknown as Reflector;
    const interceptor = new TransformInterceptor(reflector);

    const result = await lastValueFrom(
      interceptor.intercept(contextStub(), handlerStub({ ok: true })),
    );

    expect(result.message).toBe('Created');
    expect(result.data).toEqual({ ok: true });
  });

  it('maps null/undefined payloads to data: null', async () => {
    const reflector = { getAllAndOverride: () => undefined } as unknown as Reflector;
    const interceptor = new TransformInterceptor(reflector);

    const result = await lastValueFrom(
      interceptor.intercept(contextStub(), handlerStub(undefined)),
    );

    expect(result.data).toBeNull();
  });

  it('passes through a value that is already an envelope', async () => {
    const reflector = { getAllAndOverride: () => undefined } as unknown as Reflector;
    const interceptor = new TransformInterceptor(reflector);
    const envelope = { success: true, message: 'Custom', data: [1, 2, 3] };

    const result = await lastValueFrom(
      interceptor.intercept(contextStub(), handlerStub(envelope)),
    );

    expect(result).toBe(envelope);
  });
});
