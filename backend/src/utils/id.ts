import { nanoid } from 'nanoid';

export function generateId(length: number = 12): string {
  return nanoid(length);
}

export function generateNumericId(length: number = 8): string {
  const chars = '0123456789';
  let result = '';
  
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  
  return result;
}