import {
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class LocalAuthGuard extends AuthGuard('local') {
  canActivate(context: ExecutionContext) {
    // Add your custom authentication logic here
    // for example, call super.logIn(request) to establish a session.
    return super.canActivate(context);
  }

  handleRequest(err, user, info, context: ExecutionContext, status) {
    const request = context.switchToHttp().getRequest();
    const { email, password } = request.body;

    if (err || !user) {
      if (!email) {
        throw new HttpException('Email is required', HttpStatus.BAD_REQUEST);
      }
      if (!password) {
        throw new HttpException('Password is required', HttpStatus.BAD_REQUEST);
      }
      if (err instanceof UnauthorizedException) {
        const response = err.getResponse();
        const detail =
          typeof response === 'string'
            ? response
            : typeof response === 'object' &&
                response &&
                'message' in response &&
                typeof (response as { message?: unknown }).message === 'string'
              ? (response as { message: string }).message
              : err.message;
        if (
          detail.toLowerCase().includes('verify your email') ||
          detail.toLowerCase().includes('token is required') ||
          detail.toLowerCase().includes('invalid token')
        ) {
          throw new UnauthorizedException(detail);
        }
        throw new UnauthorizedException('Incorrect email or password');
      }
      throw err || new UnauthorizedException('Incorrect email or password');
    }
    return user;
  }
}
