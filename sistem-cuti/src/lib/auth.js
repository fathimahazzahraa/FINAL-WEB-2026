import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';

export const SESSION_COOKIE_NAME = 'cuti_token';

const secret = new TextEncoder().encode(
  process.env.JWT_SECRET || 'rahasia_jwt_sistem_cuti_2026'
);

export async function signToken(payload, rememberMe = false) {
  const exp = rememberMe ? '30d' : '12h';
  return await new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(exp)
    .sign(secret);
}

export async function signSession(payload, rememberMe = false) {
  return await signToken(payload, rememberMe);
}

export async function verifyToken(token) {
  try {
    const { payload } = await jwtVerify(token, secret);
    return payload;
  } catch {
    return null;
  }
}

export async function getSessionUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return await verifyToken(token);
}