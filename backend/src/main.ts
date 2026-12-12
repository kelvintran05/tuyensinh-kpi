import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { cors: false });

  app.setGlobalPrefix('api');
  app.enableCors({
    origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
      const allowed = (process.env.FRONTEND_ORIGIN ?? '*')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (!origin || allowed.includes('*') || allowed.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
      transformOptions: { enableImplicitConversion: false },
      exceptionFactory: (errors) => {
        const messages: string[] = [];
        for (const error of errors) {
          if (error.constraints) messages.push(...Object.values(error.constraints));
          if (error.children?.length) {
            for (const child of error.children) {
              if (child.constraints) messages.push(...Object.values(child.constraints));
            }
          }
        }
        return new (require('@nestjs/common').BadRequestException)(messages);
      },
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());

  const swaggerConfig = new DocumentBuilder()
    .setTitle('API Quản lý KPI tuyển sinh')
    .setDescription(
      'Hệ thống nội bộ quản lý khách hàng tiềm năng và theo dõi KPI tuyển sinh. Đăng nhập lấy JWT tại /api/auth/login.',
    )
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port, '0.0.0.0');
  Logger.log(`API chạy tại http://localhost:${port}/api - Swagger: /api/docs`, 'Bootstrap');
}

void bootstrap();
