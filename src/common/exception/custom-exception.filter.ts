import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
} from '@nestjs/common';

function toMessage(response: string | object): string {
  if (typeof response === 'string') return response;
  if (response && typeof response === 'object') {
    const body = response as Record<string, unknown>;
    if (typeof body.message === 'string') return body.message;
    if (Array.isArray(body.message)) {
      return body.message.filter((part) => typeof part === 'string').join(' ');
    }
    if (typeof body.error === 'string') return body.error;
  }
  return 'Something went wrong. Please try again.';
}

@Catch(HttpException)
export class CustomExceptionFilter implements ExceptionFilter {
  catch(exception: HttpException, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse();
    const status = exception.getStatus();

    response.status(status).json({
      success: false,
      message: toMessage(exception.getResponse()),
    });
  }
}
