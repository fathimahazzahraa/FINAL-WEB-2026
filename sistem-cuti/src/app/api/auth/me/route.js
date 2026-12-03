import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

function unauthorizedResponse(message) {
  const res = NextResponse.json({ user: null, error: message }, { status: 401 });
  res.cookies.set('cuti_token', '', { path: '/', maxAge: 0 });
  return res;
}

export async function GET() {
  try {
    const session = await getSessionUser();
    const userId = Number(session?.id);

    if (!session || !Number.isInteger(userId) || userId <= 0) {
      return unauthorizedResponse('Sesi tidak valid.');
    }

    const res = await pool.query(
      `SELECT u.id, u.username, u.email, u.full_name, u.role, u.phone, u.address,
              u.avatar_url, u.join_date, u.annual_quota, u.initial_quota, u.is_active,
              COALESCE(d_own.name, d_mem.name) AS division_name,
              COALESCE(d_own.id, d_mem.id) AS division_id,
              ldr.full_name AS leader_name
       FROM users u
       LEFT JOIN divisions d_own ON d_own.leader_id = u.id
       LEFT JOIN division_members dm ON dm.user_id = u.id
       LEFT JOIN divisions d_mem ON d_mem.id = dm.division_id
       LEFT JOIN users ldr ON ldr.id = d_mem.leader_id
       WHERE u.id = $1`,
      [userId]
    );

    if (!res.rows[0] || !res.rows[0].is_active) {
      return unauthorizedResponse('Akun tidak ditemukan atau sudah dinonaktifkan.');
    }

    return NextResponse.json({ user: res.rows[0] });
  } catch (err) {
    console.error('Error pada GET /api/auth/me:', err);
    return NextResponse.json(
      { user: null, error: 'Gagal terhubung ke database.' },
      { status: 500 }
    );
  }
}