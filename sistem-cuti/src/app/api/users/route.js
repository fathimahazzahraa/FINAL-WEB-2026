import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import pool from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

function resolveUserSort(sortKey) {
  switch (sortKey) {
    case 'name_desc':
      return 'u.full_name DESC';
    case 'join_desc':
      return 'u.join_date DESC, u.full_name ASC';
    case 'join_asc':
      return 'u.join_date ASC, u.full_name ASC';
    case 'division_asc':
      return 'd.name ASC NULLS LAST, u.full_name ASC';
    default:
      return 'u.full_name ASC';
  }
}

const ALLOWED_ROLES = ['admin', 'user', 'leader', 'hrd'];

export async function GET(request) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const handoverOnly = searchParams.get('handover_only') === 'true';

    if (handoverOnly) {
      const divRes = await pool.query(
        `SELECT COALESCE(d_own.id, dm.division_id) AS division_id
         FROM users u
         LEFT JOIN divisions d_own ON d_own.leader_id = u.id
         LEFT JOIN division_members dm ON dm.user_id = u.id
         WHERE u.id = $1
         LIMIT 1`,
        [Number(session.id)]
      );

      const userDivisionId = divRes.rows[0]?.division_id;
      if (!userDivisionId) {
        return NextResponse.json([]);
      }

      const colleaguesRes = await pool.query(
        `SELECT DISTINCT
            u.id,
            u.full_name,
            u.username,
            u.email,
            u.role,
            d.name AS division_name
         FROM users u
         JOIN divisions d ON d.id = $1
         LEFT JOIN division_members dm ON dm.division_id = d.id AND dm.user_id = u.id
         WHERE u.is_active = TRUE
           AND u.id <> $2
           AND (dm.user_id IS NOT NULL OR d.leader_id = u.id)
         ORDER BY u.full_name ASC`,
        [Number(userDivisionId), Number(session.id)]
      );

      return NextResponse.json(colleaguesRes.rows);
    }

    if (session.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const role = searchParams.get('role') || '';
    const divisionId = searchParams.get('division_id') || '';
    const active = searchParams.get('active') || '';
    const tenure = searchParams.get('tenure') || '';
    const sort = searchParams.get('sort') || 'name_asc';

    const conditions = [];
    const values = [];

    if (role) {
      values.push(role);
      conditions.push(`u.role = $${values.length}`);
    }

    if (divisionId) {
      values.push(Number(divisionId));
      conditions.push(`COALESCE(d_own.id, dm.division_id) = $${values.length}`);
    }

    if (active === 'true' || active === 'false') {
      values.push(active === 'true');
      conditions.push(`u.is_active = $${values.length}`);
    }

    if (tenure === 'gte1') {
      conditions.push(`u.join_date <= CURRENT_DATE - INTERVAL '1 year'`);
    } else if (tenure === 'lt1') {
      conditions.push(`u.join_date > CURRENT_DATE - INTERVAL '1 year'`);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const orderBy = resolveUserSort(sort);

    const res = await pool.query(
      `SELECT
          u.id,
          u.username,
          u.email,
          u.full_name,
          u.role,
          u.phone,
          u.address,
          u.avatar_url,
          u.join_date,
          u.annual_quota,
          u.initial_quota,
          u.is_active,
          COALESCE(d_own.id, dm.division_id) AS division_id,
          COALESCE(d_own.name, d_mem.name) AS division_name
       FROM users u
       LEFT JOIN divisions d_own ON d_own.leader_id = u.id
       LEFT JOIN division_members dm ON dm.user_id = u.id
       LEFT JOIN divisions d_mem ON d_mem.id = dm.division_id
       ${whereClause}
       ORDER BY ${orderBy}`,
      values
    );

    return NextResponse.json(res.rows);
  } catch (err) {
    console.error('Error pada GET /api/users:', err);
    return NextResponse.json({ error: 'Gagal memuat data pengguna.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (session.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Format data tidak valid.' }, { status: 400 });
    }

    const username = String(body.username || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const fullName = String(body.full_name || '').trim();
    const role = String(body.role || 'user').trim();
    const phone = String(body.phone || '').trim();
    const address = String(body.address || '').trim();
    const quota = Number(body.annual_quota ?? 12);
    const isActive = body.is_active !== undefined ? Boolean(body.is_active) : true;

    const rawJoinDate = String(body.join_date || '').trim();
    const joinDate = /^\d{4}-\d{2}-\d{2}$/.test(rawJoinDate) ? rawJoinDate : null;

    if (!username || !email || !password || !fullName) {
      return NextResponse.json(
        { error: 'Username, email, password, dan nama lengkap wajib diisi.' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Password minimal 6 karakter.' },
        { status: 400 }
      );
    }

    if (!ALLOWED_ROLES.includes(role)) {
      return NextResponse.json({ error: 'Role pengguna tidak valid.' }, { status: 400 });
    }

    if (!Number.isFinite(quota) || quota < 0) {
      return NextResponse.json(
        { error: 'Kuota cuti awal harus berupa angka >= 0.' },
        { status: 400 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const inserted = await pool.query(
      `INSERT INTO users (
          username,
          email,
          password,
          full_name,
          role,
          phone,
          address,
          join_date,
          annual_quota,
          initial_quota,
          is_active
       )
       VALUES (
          $1,
          $2,
          $3,
          $4,
          $5,
          $6,
          $7,
          COALESCE($8::date, CURRENT_DATE),
          $9,
          $9,
          $10
       )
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
        hashedPassword,
        fullName,
        role,
        phone,
        address,
        joinDate,
        quota,
        isActive,
      ]
    );

    return NextResponse.json(inserted.rows[0], { status: 201 });
  } catch (err) {
    console.error('Error pada POST /api/users:', err);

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
      { error: 'Gagal menyimpan data pengguna.' },
      { status: 500 }
    );
  }
}