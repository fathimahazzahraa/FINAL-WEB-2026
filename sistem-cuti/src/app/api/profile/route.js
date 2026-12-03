import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import pool from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

export async function PUT(request) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const targetId =
      session.role === 'admin' && body.target_id
        ? Number(body.target_id)
        : Number(session.id);

    const existingRes = await pool.query('SELECT * FROM users WHERE id = $1', [targetId]);
    const existing = existingRes.rows[0];
    if (!existing) {
      return NextResponse.json({ error: 'Pengguna tidak ditemukan.' }, { status: 404 });
    }

    const isSelfEdit = targetId === Number(session.id);

    // Larang Admin mengubah role dan status aktif akunnya sendiri
    if (session.role === 'admin' && isSelfEdit) {
      if (body.role && body.role !== existing.role) {
        return NextResponse.json(
          { error: 'Admin tidak diperbolehkan mengubah role akunnya sendiri.' },
          { status: 403 }
        );
      }
      if (body.is_active !== undefined && Boolean(body.is_active) !== existing.is_active) {
        return NextResponse.json(
          { error: 'Admin tidak diperbolehkan menonaktifkan akunnya sendiri.' },
          { status: 403 }
        );
      }
    }

    const fullName = String(body.full_name || existing.full_name).trim();
    const username = String(body.username || existing.username).trim();
    const email = String(body.email || existing.email).trim();
    const phone = body.phone !== undefined ? String(body.phone).trim() : existing.phone;
    const address = body.address !== undefined ? String(body.address).trim() : existing.address;
    const avatarUrl = body.avatar_url !== undefined ? body.avatar_url : existing.avatar_url;

    const dup = await pool.query(
      'SELECT id FROM users WHERE (username = $1 OR email = $2) AND id <> $3',
      [username, email, targetId]
    );
    if (dup.rows.length > 0) {
      return NextResponse.json(
        { error: 'Username atau email sudah digunakan oleh akun lain.' },
        { status: 409 }
      );
    }

    let passwordHash = existing.password_hash;
    if (body.new_password && String(body.new_password).trim().length > 0) {
      if (String(body.new_password).trim().length < 6) {
        return NextResponse.json(
          { error: 'Password baru minimal 6 karakter.' },
          { status: 400 }
        );
      }
      passwordHash = await bcrypt.hash(String(body.new_password).trim(), 10);
    }

    const role =
      session.role === 'admin' && !isSelfEdit && body.role ? body.role : existing.role;
    const annualQuota =
      session.role === 'admin' && body.annual_quota !== undefined
        ? Number(body.annual_quota)
        : Number(existing.annual_quota);
    const isActive =
      session.role === 'admin' && !isSelfEdit && body.is_active !== undefined
        ? Boolean(body.is_active)
        : existing.is_active;

    const updated = await pool.query(
      `UPDATE users
       SET full_name = $1,
           username = $2,
           email = $3,
           phone = $4,
           address = $5,
           avatar_url = $6,
           password_hash = $7,
           role = $8,
           annual_quota = $9,
           is_active = $10,
           updated_at = NOW()
       WHERE id = $11
       RETURNING id, username, email, full_name, role, phone, address, avatar_url, annual_quota, is_active`,
      [
        fullName,
        username,
        email,
        phone,
        address,
        avatarUrl,
        passwordHash,
        role,
        annualQuota,
        isActive,
        targetId,
      ]
    );

    return NextResponse.json({
      message: 'Profil berhasil diperbarui.',
      user: updated.rows[0],
    });
  } catch (err) {
    console.error('Error pada PUT /api/profile:', err);
    return NextResponse.json({ error: 'Gagal memperbarui profil.' }, { status: 500 });
  }
}