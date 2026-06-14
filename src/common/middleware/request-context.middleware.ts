import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  use(req: Request, _res: Response, next: NextFunction) {
    const userId = req.headers['x-user-id'] as string;
    const userName = req.headers['x-user-name'] as string;
    const userRole = req.headers['x-user-role'] as string;
    const clientIp =
      (req.headers['x-forwarded-for'] as string) ||
      req.socket.remoteAddress ||
      '';

    req['userId'] = userId;
    req['userName'] = userName;
    req['userRole'] = userRole;
    req['clientIp'] = clientIp;

    next();
  }
}

export interface RequestContext {
  userId: string;
  userName: string;
  userRole: string;
  clientIp: string;
}
