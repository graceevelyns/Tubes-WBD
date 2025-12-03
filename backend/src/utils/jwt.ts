import jwt from 'jsonwebtoken';
import { env } from '@/config/env';

export interface JwtPayload {
  id: string;
  email: string;
  role: 'admin' | 'buyer' | 'seller';
  username?: string;
}

export interface RefreshTokenPayload {
  id: string;
  email: string;
}

export function generateJWT(payload: JwtPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: '1h' });
}

export function generateToken(payload: JwtPayload): string {
  return generateJWT(payload);
}

export function signJwt(payload: JwtPayload, expiresIn: string = '24h'): string {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn } as jwt.SignOptions);
}

export function verifyJwt(token: string): JwtPayload {
  return jwt.verify(token, env.JWT_SECRET) as JwtPayload;
}

export function verifyToken(token: string): JwtPayload | null {
  try {
    return jwt.verify(token, env.JWT_SECRET) as JwtPayload;
  } catch (error) {
    return null;
  }
}

export function generateRefreshToken(payload: RefreshTokenPayload): string {
  return jwt.sign(payload, env.JWT_REFRESH_SECRET || env.JWT_SECRET, { expiresIn: '7d' });
}

export function verifyRefreshToken(token: string): RefreshTokenPayload | null {
  try {
    return jwt.verify(token, env.JWT_REFRESH_SECRET || env.JWT_SECRET) as RefreshTokenPayload;
  } catch (error) {
    return null;
  }
}