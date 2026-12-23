import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { NodeEnv } from './config/env.validation.js';

/** Environments where the interactive API docs are published. */
const DOCS_ENVIRONMENTS: ReadonlySet<NodeEnv> = new Set([
  NodeEnv.Development,
  NodeEnv.Test,
]);

/**
 * Global application setup, shared by main.ts and the end-to-end tests so
 * both run the exact same configuration.
 */
export function configureApp(
  app: NestExpressApplication,
  nodeEnv: NodeEnv,
): void {
  // Standard security headers (HSTS, nosniff, frame and referrer policies, CSP).
  app.use(helmet());
  if (nodeEnv === NodeEnv.Production) {
    // Render runs one reverse proxy in front of the app: trust exactly one hop
    // so req.ip is the real client (rate limiting). Never trust more hops,
    // or clients could spoof X-Forwarded-For.
    app.set('trust proxy', 1);
  }
  // Do not advertise the underlying framework to clients.
  app.disable('x-powered-by');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.enableShutdownHooks();

  // Allowlist, not "!== production": a misconfigured environment must not
  // expose the full API map.
  if (DOCS_ENVIRONMENTS.has(nodeEnv)) {
    setupApiDocs(app);
  }
}

function setupApiDocs(app: NestExpressApplication): void {
  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('TeDigitalizo API')
      .setDescription('API of the TeDigitalizo learning lab platform')
      .setVersion('0.1.0')
      .addBearerAuth()
      .build(),
  );
  SwaggerModule.setup('docs', app, document);
}
