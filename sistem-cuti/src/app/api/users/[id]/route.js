import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import pool from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

const ALLOWED_ROLES = ['admin', 'user', 'leader', 'hrd'];

export async function PUT(request, context) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (session.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await context.params;
    const targetId = Number(id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      return NextResponse.json({ error: 'ID pengguna tidak valid.' }, { status: 400 });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Format data tidak valid.' }, { status: 400 });
    }

    const username = String(body.username || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const fullName = String(body.full_name || '').trim();
    const phone = String(body.phone || '').trim();
    const address = String(body.address || '').trim();
    const rawPassword = String(body.new_password || body.password || '');

    if (!username || !email || !fullName) {
      return NextResponse.json(
        { error: 'Username, email, dan nama lengkap wajib diisi.' },
        { status: 400 }
      );
    }

    const existingRes = await pool.query(
      `SELECT id, role, is_active, annual_quota
       FROM users
       WHERE id = $1
       LIMIT 1`,
      [targetId]
    );

    if (existingRes.rows.length === 0) {
      return NextResponse.json({ error: 'Pengguna tidak ditemukan.' }, { status: 404 });
    }

    const currentTarget = existingRes.rows[0];
    const isSelfEdit = Number(session.id) === targetId;

    let nextRole = body.role ? String(body.role).trim() : currentTarget.role;
    if (!ALLOWED_ROLES.includes(nextRole)) {
      return NextResponse.json({ error: 'Role pengguna tidak valid.' }, { status: 400 });
    }

    let nextIsActive =
      body.is_active !== undefined ? Boolean(body.is_active) : currentTarget.is_active;

    if (isSelfEdit) {
      if (nextRole !== currentTarget.role) {
        return NextResponse.json(
          { error: 'Admin tidak dapat mengubah role akunnya sendiri.' },
          { status: 400 }
        );
      }
      if (nextIsActive === false) {
        return NextResponse.json(
          { error: 'Admin tidak dapat menonaktifkan akunnya sendiri.' },
          { status: 400 }
        );
      }
      nextRole = currentTarget.role;
      nextIsActive = true;
    }

    const quota =
      body.annual_quota !== undefined && body.annual_quota !== ''
        ? Number(body.annual_quota)
        : Number(currentTarget.annual_quota);

    if (!Number.isFinite(quota) || quota < 0) {
      return NextResponse.json(
        { error: 'Kuota cuti tahunan harus berupa angka >= 0.' },
        { status: 400 }
      );
    }

    let hashedPassword = null;
    if (rawPassword.length > 0) {
      if (rawPassword.length < 6) {
        return NextResponse.json(
          { error: 'Password baru minimal 6 karakter.' },
          { status: 400 }
        );
      }
      hashedPassword = await bcrypt.hash(rawPassword, 10);
    }

    const updated = await pool.query(
      `UPDATE users
       SET username = $1,
           email = $2,
           full_name = $3,
           role = $4,
           phone = $5,
           address = $6,
           annual_quota = $7,
           is_active = $8,
           password = COALESCE($9, password),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $10
       RETURNING
          id,
          username,
          email,
          full_name,
          role,
          phone,
          address,
          avatar_url,
          join_date,
          annual_quota,
          initial_quota,
          is_active`,
      [
        username,
        email,
        fullName,
        nextRole,
        phone,
        address,
        quota,
        nextIsActive,
        hashedPassword,
        targetId,
      ]
    );

    return NextResponse.json({
      message: 'Data pengguna berhasil diperbarui.',
      data: updated.rows[0],
    });
  } catch (err) {
    console.error('Error pada PUT /api/users/[id]:', err);

    if (err?.code === '23505') {
      const detail = String(err?.detail || '');
      if (detail.includes('username')) {
        return NextResponse.json(
          { error: 'Username sudah digunakan pengguna lain.' },
          { status: 409 }
        );
      }
      if (detail.includes('email')) {
        return NextResponse.json(
          { error: 'Email sudah digunakan pengguna lain.' },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: 'Username atau email sudah terdaftar.' },
        { status: 409 }
      );
    }

    if (err?.code === '22P02' || err?.code === '23514') {
      return NextResponse.json(
        { error: 'Format atau nilai data pengguna tidak sesuai aturan.' },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'Gagal memperbaharui pengguna.' },
      { status: 500 }
    );
  }
}

export async function DELETE(_request, context) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (session.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await context.params;
    const targetId = Number(id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      return NextResponse.json({ error: 'ID pengguna tidak valid.' }, { status: 400 });
    }

    if (Number(session.id) === targetId) {
      return NextResponse.json(
        { error: 'Anda tidak dapat menghapus akun Anda sendiri.' },
        { status: 400 }
      );
    }

    const targetRes = await pool.query(
      `SELECT id, role FROM users WHERE id = $1 LIMIT 1`,
      [targetId]
    );

    if (targetRes.rows.length === 0) {
      return NextResponse.json({ error: 'Pengguna tidak ditemukan.' }, { status: 404 });
    }

    if (!['user', 'leader'].includes(targetRes.rows[0].role)) {
      return NextResponse.json(
        { error: 'Hanya pengguna dengan role Karyawan atau Ketua Divisi yang dapat dihapus.' },
        { status: 400 }
      );
    }

    await pool.query(`DELETE FROM users WHERE id = $1`, [targetId]);

    return NextResponse.json({ message: 'Pengguna berhasil dihapus.' });
  } catch (err) {
    console.error('Error pada DELETE /api/users/[id]:', err);

    if (err?.code === '23503') {
      return NextResponse.json(
        { error: 'Pengguna tidak dapat dihapus karena masih terikat sebagai Ketua Divisi atau data terkait.' },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { error: 'Gagal menghapus pengguna.' },
      { status: 500 }
    );
  }
}