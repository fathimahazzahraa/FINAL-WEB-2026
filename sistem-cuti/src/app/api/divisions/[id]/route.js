import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

export async function PUT(request, { params }) {
  const admin = await getSessionUser();
  if (!admin || admin.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await params;
  const divId = Number(id);
  const { name, description, leader_id } = await request.json();

  if (!name?.trim() || !leader_id) {
    return NextResponse.json({ error: 'Nama divisi dan Ketua Divisi wajib diisi.' }, { status: 400 });
  }

  const leaderIdNum = Number(leader_id);

  const dupName = await pool.query('SELECT id FROM divisions WHERE LOWER(name) = $1 AND id != $2', [
    name.trim().toLowerCase(),
    divId,
  ]);
  if (dupName.rows.length > 0) {
    return NextResponse.json({ error: 'Nama divisi sudah digunakan.' }, { status: 409 });
  }

  const dupLeader = await pool.query('SELECT name FROM divisions WHERE leader_id = $1 AND id != $2', [
    leaderIdNum,
    divId,
  ]);
  if (dupLeader.rows.length > 0) {
    return NextResponse.json(
      { error: `Ketua Divisi tidak boleh merangkap (sudah memimpin "${dupLeader.rows[0].name}").` },
      { status: 409 }
    );
  }

  await pool.query('UPDATE divisions SET name = $1, description = $2, leader_id = $3 WHERE id = $4', [
    name.trim(),
    description || '',
    leaderIdNum,
    divId,
  ]);

  return NextResponse.json({ message: 'Divisi berhasil diperbarui.' });
}

export async function DELETE(request, { params }) {
  const admin = await getSessionUser();
  if (!admin || admin.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await params;
  await pool.query('DELETE FROM divisions WHERE id = $1', [Number(id)]);
  return NextResponse.json({ message: 'Divisi dihapus dan atribut divisi seluruh anggotanya telah dilepas.' });
}