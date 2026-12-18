import type { NextFunction, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { adminAuth } from './firebaseAdmin.ts';

export interface AuthenticatedUser {
  uid: string;
  email?: string;
  emailVerified: boolean;
  name?: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

export async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = (req.headers.authorization || '').trim();
  if (!authHeader.toLowerCase().startsWith('bearer ')) {
    res.status(401).json({
      error: 'يرجى تسجيل الدخول بحساب Google أولاً لتشغيل فحص الذكاء الاصطناعي.',
    });
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token || token.length > 4096) {
    res.status(401).json({
      error: 'رمز التحقق (Firebase ID Token) غير صالح أو مفقود.',
    });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = {
      uid: decoded.uid,
      email: typeof decoded.email === 'string' ? decoded.email : undefined,
      emailVerified: decoded.email_verified === true,
      name: typeof decoded.name === 'string' ? decoded.name : undefined,
    };
    next();
  } catch {
    res.status(401).json({
      error: 'انتهت صلاحية الجلسة، يرجى إعادة تسجيل الدخول والمحاولة مجدداً.',
    });
  }
}

export const scannerAnalyzeRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => {
    const authReq = req as AuthenticatedRequest;
    return authReq.user?.uid || 'unauthenticated';
  },
  message: {
    error: 'تم تجاوز الحد المؤقت لطلبات تحليل أكواد السكانير، حاول بعد بضع دقائق.',
  },
});
