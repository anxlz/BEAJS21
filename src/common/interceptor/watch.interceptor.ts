import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import type { Request } from 'express';
import { finalize, Observable } from 'rxjs';

@Injectable()
export class WatchInterceptor implements NestInterceptor {
  private readonly logger = new Logger('Request');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const now = Date.now();

    // Class + Handler
    const target = `${context.getClass().name}.${context.getHandler().name}`;

    // Context Type
    switch (context.getType<string>()) {
      case 'http': {
        const req = context.switchToHttp().getRequest<Request>();
        this.logger.log(`[http] ${req.method} ${req.originalUrl} -> ${target}`);
        break;
      }
      default:
        this.logger.log(`[${context.getType<string>()}] ${target}`);
    }

    // Runs On Errors
    return next
      .handle()
      .pipe(
        finalize(() =>
          this.logger.log(`${target} Execution time: ${Date.now() - now}ms`),
        ),
      );
  }
}
