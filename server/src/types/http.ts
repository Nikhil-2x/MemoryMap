import type { Request, Response } from 'express';

/** Response locals populated by the requireAuth middleware. */
export interface AuthLocals {
  userId: string;
}
export type AuthResponse = Response<unknown, AuthLocals>;
export type Handler = (req: Request, res: AuthResponse) => Promise<void>;
