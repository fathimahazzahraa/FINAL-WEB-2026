import { NextResponse } from 'next/server';

export async function POST() {
  const response = NextResponse.json({ message: 'Logout berhasil' });
  response.cookies.set('cuti_token', '', { path: '/', maxAge: 0 });
  return response;
}