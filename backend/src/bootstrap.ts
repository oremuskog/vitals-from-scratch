import { INestApplication, ValidationPipe } from '@nestjs/common';

/** Configuration commune à main.ts et aux tests e2e. */
export function configureApp(app: INestApplication) {
  app.enableCors({ origin: process.env.FRONT_ORIGIN ?? 'http://localhost:4200' });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.enableShutdownHooks();
}