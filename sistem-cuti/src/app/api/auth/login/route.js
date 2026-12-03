import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import pool from '@/lib/db';
import { signToken } from '@/lib/auth';

const COOKIE_NAME = 'cuti_token';

export async function POST(request) {
  try {
    const body = await request.json();
    const identifier = String(body.identifier || body.username || body.email || '').trim();
    const password = String(body.password || '');
    const rememberMe = Boolean(body.remember_me);

    if (!identifier || !password) {
      return NextResponse.json(
        { error: 'Username/email dan password wajib diisi.' },
        { status: 400 }
      );
    }

    const res = await pool.query(
      `SELECT id, username, email, password, full_name, role, is_active
       FROM users
       WHERE LOWER(username) = LOWER($1) OR LOWER(email) = LOWER($1)
       LIMIT 1`,
      [identifier]
    );

    const user = res.rows[0];
    if (!user) {
      return NextResponse.json(
        { error: 'Username/email atau password salah.' },
        { status: 401 }
      );
    }

    if (!user.is_active) {
      return NextResponse.json(
        { error: 'Akun Anda sedang dinonaktifkan. Hubungi Admin atau HRD.' },
        { status: 403 }
      );
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return NextResponse.json(
        { error: 'Username/email atau password salah.' },
        { status: 401 }
      );
    }

    const maxAgeSeconds = rememberMe ? 60 * 60 * 24 * 30 : 60 * 60 * 12;
    const token = await signToken(
      {
        id: user.id,
        username: user.username,
        role: user.role,
      },
      rememberMe
    );

    const response = NextResponse.json({
      message: 'Login berhasil.',
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        full_name: user.full_name,
        role: user.role,
      },
    });

    response.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: maxAgeSeconds,
      secure: process.env.NODE_ENV === 'production',
    });

    return response;
  } catch (err) {
    console.error('Error pada POST /api/auth/login:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan saat proses login.' },
      { status: 500 }
    );
  }
}