import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { TransformInterceptor } from '../src/common/interceptors/transform.interceptor';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { Reflector } from '@nestjs/core';

// Boots the whole application, so it requires a reachable PostgreSQL database
// (set DATABASE_URL). Run with: npm run test:e2e
describe('App (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    app.useGlobalInterceptors(new TransformInterceptor(app.get(Reflector)));
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('wraps success responses in the { success, message, data } envelope', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/public/organizations')
      .expect(200);

    expect(res.body).toMatchObject({ success: true });
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it('rejects an invalid super-admin login with the failure envelope', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/auth/super-admin/login')
      .send({ username: 'nope', password: 'wrong' })
      .expect(401);

    expect(res.body).toMatchObject({ success: false });
    expect(res.body.data).toBeNull();
  });
});
