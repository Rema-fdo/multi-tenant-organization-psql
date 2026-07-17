import { NestFactory } from "@nestjs/core";
import { ConfigService } from "@nestjs/config";
import { Logger, ValidationPipe } from "@nestjs/common";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  app.setGlobalPrefix("api");
  app.enableCors({
    origin: config.get<string>("webOrigin"),
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Swagger / OpenAPI at /api/docs. The global envelope is applied by the
  // interceptor at runtime; documented shapes describe the `data` payload.
  const swaggerConfig = new DocumentBuilder()
    .setTitle("Multi-tenant Feature Platform API")
    .setDescription(
      "Super Admin, Organization Admin and End User APIs. All responses use " +
        "the envelope { success, message, data }.",
    )
    .setVersion("1.0")
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup("api/docs", app, document, {
      customCssUrl: [
        "https://cdn.jsdelivr.net/npm/swagger-ui-dist/swagger-ui.css",
      ],
      customJs: [
        "https://cdn.jsdelivr.net/npm/swagger-ui-dist/swagger-ui-bundle.js",
        "https://cdn.jsdelivr.net/npm/swagger-ui-dist/swagger-ui-standalone-preset.js",
      ],
    });

  const port = config.get<number>("port") ?? 4000;
  await app.listen(port);
  Logger.log(
    `API listening on http://localhost:${port}/api (docs at /api/docs)`,
    "Bootstrap",
  );
}

bootstrap();
