import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const res = await pool.query(
    'SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20',
    [Number(user.id)]
  );
  return NextResponse.json(res.rows);
}

export async function PATCH() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  await pool.query('UPDATE notifications SET is_read = TRUE WHERE user_id = $1', [Number(user.id)]);
  return NextResponse.json({ message: 'Semua notifikasi ditandai terbaca.' });
}