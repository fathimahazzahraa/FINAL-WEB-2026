import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

export async function POST(request, { params }) {
  const admin = await getSessionUser();
  if (!admin || admin.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await params;
  const divId = Number(id);
  const { user_id } = await request.json();
  if (!user_id) return NextResponse.json({ error: 'Pilih karyawan terlebih dahulu.' }, { status: 400 });

  const userIdNum = Number(user_id);

  const exist = await pool.query('SELECT division_id FROM division_members WHERE user_id = $1', [userIdNum]);
  if (exist.rows.length > 0) {
    return NextResponse.json({ error: 'Karyawan ini sudah terdaftar di sebuah divisi.' }, { status: 409 });
  }

  await pool.query('INSERT INTO division_members (division_id, user_id) VALUES ($1, $2)', [divId, userIdNum]);
  return NextResponse.json({ message: 'Anggota berhasil ditambahkan ke divisi.' }, { status: 201 });
}

export async function DELETE(request, { params }) {
  const admin = await getSessionUser();
  if (!admin || admin.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get('user_id');

  await pool.query('DELETE FROM division_members WHERE division_id = $1 AND user_id = $2', [
    Number(id),
    Number(userId),
  ]);
  return NextResponse.json({ message: 'Anggota berhasil dikeluarkan dari divisi.' });
}