import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

function resolveDivisionSort(sortKey) {
  switch (sortKey) {
    case 'name_desc':
      return 'd.name DESC';
    case 'members_desc':
      return 'member_count DESC, d.name ASC';
    case 'members_asc':
      return 'member_count ASC, d.name ASC';
    case 'created_desc':
      return 'd.created_at DESC, d.name ASC';
    case 'created_asc':
      return 'd.created_at ASC, d.name ASC';
    default:
      return 'd.name ASC';
  }
}

export async function GET(request) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const sort = searchParams.get('sort') || 'name_asc';
    const orderBy = resolveDivisionSort(sort);

    const divisionsRes = await pool.query(
      `SELECT
          d.id,
          d.name,
          d.description,
          d.leader_id,
          d.created_at,
          u.full_name AS leader_name,
          u.email AS leader_email,
          u.role AS leader_role,
          COUNT(dm.id)::int AS member_count
       FROM divisions d
       JOIN users u ON u.id = d.leader_id
       LEFT JOIN division_members dm ON dm.division_id = d.id
       GROUP BY d.id, u.full_name, u.email, u.role
       ORDER BY ${orderBy}`
    );

    const membersRes = await pool.query(
      `SELECT
          dm.id AS membership_id,
          dm.division_id,
          dm.joined_at,
          u.id AS user_id,
          u.full_name,
          u.username,
          u.email,
          u.role,
          u.is_active,
          u.annual_quota
       FROM division_members dm
       JOIN users u ON u.id = dm.user_id
       ORDER BY u.full_name ASC`
    );

    // Semua karyawan (role = 'user') yang aktif dan BELUM menjadi Ketua Divisi di divisi mana pun
    // (tetap mencakup yang sudah menjadi anggota divisi)
    const availableLeadersRes = await pool.query(
      `SELECT
          u.id,
          u.full_name,
          u.username,
          u.email,
          u.role,
          u.is_active,
          d_cur.name AS current_division_name
       FROM users u
       LEFT JOIN divisions d_leader ON d_leader.leader_id = u.id
       LEFT JOIN division_members dm ON dm.user_id = u.id
       LEFT JOIN divisions d_cur ON d_cur.id = dm.division_id
       WHERE u.is_active = TRUE
         AND u.role = 'user'
         AND d_leader.id IS NULL
       ORDER BY u.full_name ASC`
    );

    // Karyawan yang belum masuk keanggotaan divisi mana pun (untuk tambah anggota divisi)
    const unassignedUsersRes = await pool.query(
      `SELECT
          u.id,
          u.full_name,
          u.username,
          u.email,
          u.role,
          u.is_active
       FROM users u
       LEFT JOIN divisions d_leader ON d_leader.leader_id = u.id
       LEFT JOIN division_members dm ON dm.user_id = u.id
       WHERE u.is_active = TRUE
         AND u.role = 'user'
         AND d_leader.id IS NULL
         AND dm.id IS NULL
       ORDER BY u.full_name ASC`
    );

    const membersByDivision = {};
    for (const m of membersRes.rows) {
      if (!membersByDivision[m.division_id]) {
        membersByDivision[m.division_id] = [];
      }
      membersByDivision[m.division_id].push(m);
    }

    const enrichedDivisions = divisionsRes.rows.map((d) => ({
      ...d,
      members: membersByDivision[d.id] || [],
    }));

    return NextResponse.json({
      divisions: enrichedDivisions,
      availableLeaders: availableLeadersRes.rows,
      unassignedUsers: unassignedUsersRes.rows,
    });
  } catch (err) {
    console.error('Error pada GET /api/divisions:', err);
    return NextResponse.json({ error: 'Gagal memuat data divisi.' }, { status: 500 });
  }
}

export async function POST(request) {
  const client = await pool.connect();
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

    const name = String(body.name || '').trim();
    const description = String(body.description || '').trim();
    const leaderId = Number(body.leader_id);

    if (!name) {
      return NextResponse.json({ error: 'Nama divisi wajib diisi.' }, { status: 400 });
    }

    if (!Number.isInteger(leaderId) || leaderId <= 0) {
      return NextResponse.json({ error: 'Ketua divisi wajib dipilih.' }, { status: 400 });
    }

    await client.query('BEGIN');

    const leaderCheck = await client.query(
      `SELECT u.id, u.role, u.is_active, d.id AS existing_div_id
       FROM users u
       LEFT JOIN divisions d ON d.leader_id = u.id
       WHERE u.id = $1
       FOR UPDATE OF u`,
      [leaderId]
    );

    if (leaderCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ error: 'Calon ketua divisi tidak ditemukan.' }, { status: 404 });
    }

    const candidate = leaderCheck.rows[0];
    if (!candidate.is_active) {
      await client.query('ROLLBACK');
      return NextResponse.json({ error: 'Calon ketua divisi tidak aktif.' }, { status: 400 });
    }

    if (candidate.existing_div_id) {
      await client.query('ROLLBACK');
      return NextResponse.json(
        { error: 'Pengguna tersebut sudah menjadi Ketua Divisi pada divisi lain.' },
        { status: 409 }
      );
    }

    const inserted = await client.query(
      `INSERT INTO divisions (name, description, leader_id)
       VALUES ($1, $2, $3)
       RETURNING id, name, description, leader_id, created_at`,
      [name, description, leaderId]
    );

    // Jika sebelumnya ia terdaftar sebagai anggota biasa, keluarkan dari division_members agar tidak rangkap
    await client.query(
      `DELETE FROM division_members WHERE user_id = $1`,
      [leaderId]
    );

    // Promosikan menjadi role 'leader' jika sebelumnya 'user'
    if (candidate.role === 'user') {
      await client.query(
        `UPDATE users SET role = 'leader', updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
        [leaderId]
      );
    }

    await client.query('COMMIT');
    return NextResponse.json(inserted.rows[0], { status: 201 });
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {}
    console.error('Error pada POST /api/divisions:', err);

    if (err?.code === '23505') {
      return NextResponse.json(
        { error: 'Nama divisi sudah digunakan atau ketua divisi sudah terikat.' },
        { status: 409 }
      );
    }

    return NextResponse.json({ error: 'Gagal membuat divisi baru.' }, { status: 500 });
  } finally {
    client.release();
  }
}