
import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import {
  calculateWorkingDays,
  getTenureMonths,
  generateRequestCode,
} from '@/lib/leaveUtils';

function resolveLeaveSort(sortKey) {
  switch (sortKey) {
    case 'oldest':
      return 'lr.created_at ASC';
    case 'start_asc':
      return 'lr.start_date ASC';
    default:
      return 'lr.created_at DESC';
  }
}

// =========================================
// GET: MENGAMBIL DATA PENGAJUAN CUTI
// =========================================
export async function GET(request) {
  try {
    const user = await getSessionUser();

    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);

    const status = searchParams.get('status') || '';
    const scope = searchParams.get('scope') || 'mine';
    const sort = searchParams.get('sort') || 'newest';

    if (!['mine', 'leader_queue', 'hrd_queue'].includes(scope)) {
      return NextResponse.json(
        { error: 'Scope pengajuan tidak valid.' },
        { status: 400 }
      );
    }

    if (
      (scope === 'leader_queue' && user.role !== 'leader') ||
      (scope === 'hrd_queue' && user.role !== 'hrd')
    ) {
      return NextResponse.json(
        { error: 'Kamu tidak memiliki akses ke antrean ini.' },
        { status: 403 }
      );
    }

    const conditions = [];
    const values = [];

    if (scope === 'mine') {
      values.push(Number(user.id));
      conditions.push(`lr.user_id = $${values.length}`);
    } else if (scope === 'leader_queue') {
      values.push(Number(user.id));
      conditions.push(`d.leader_id = $${values.length}`);
      conditions.push(`u.role = 'user'`);

      if (!status) {
        conditions.push(`lr.status = 'Pending'`);
      }
    } else if (scope === 'hrd_queue') {
      conditions.push(`
        (
          lr.status = 'Approved by Leader'
          OR (
            lr.status = 'Pending'
            AND u.role = 'leader'
          )
        )
      `);
    }

    if (status && scope !== 'hrd_queue') {
      values.push(status);
      conditions.push(`lr.status = $${values.length}`);
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(' AND ')}`
      : '';

    const orderBy = resolveLeaveSort(sort);

    const result = await pool.query(
      `SELECT
          lr.*,
          u.full_name AS employee_name,
          u.avatar_url AS employee_avatar,
          u.role AS employee_role,
          u.annual_quota AS employee_quota,

          lt.name AS leave_type_name,
          lt.code AS leave_type_code,
          lt.default_quota,
          lt.deducts_annual_quota,

          d.name AS division_name,

          ho.full_name AS handover_name,
          la.full_name AS leader_approver_name,
          ha.full_name AS hrd_approver_name

       FROM leave_requests lr

       JOIN users u
         ON u.id = lr.user_id

       JOIN leave_types lt
         ON lt.id = lr.leave_type_id

       LEFT JOIN divisions d
         ON d.id = lr.division_id

       LEFT JOIN users ho
         ON ho.id = lr.handover_user_id

       LEFT JOIN users la
         ON la.id = lr.leader_approver_id

       LEFT JOIN users ha
         ON ha.id = lr.hrd_approver_id

       ${whereClause}

       ORDER BY ${orderBy}`,
      values
    );

    return NextResponse.json(result.rows);

  } catch (err) {
    console.error('GET leaves error:', err);

    return NextResponse.json(
      { error: 'Gagal mengambil data pengajuan cuti.' },
      { status: 500 }
    );
  }
}

// =========================================
// POST: MENGAJUKAN CUTI BARU
// KUOTA BELUM DIKURANGI
// =========================================
export async function POST(request) {
  const session = await getSessionUser();

  if (!session || !['user', 'leader'].includes(session.role)) {
    return NextResponse.json(
      {
        error:
          'Hanya Karyawan atau Ketua Divisi yang dapat mengajukan cuti.',
      },
      { status: 403 }
    );
  }

  let body;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Format data pengajuan tidak valid.' },
      { status: 400 }
    );
  }

  const {
    leave_type_id,
    is_half_day,
    start_date,
    end_date,
    reason,
    handover_user_id,
    handover_notes,
    attachment_url,
    leave_address,
    emergency_phone,
  } = body;

  // 1. VALIDASI INPUT WAJIB
  if (
    !leave_type_id ||
    !start_date ||
    !end_date ||
    typeof reason !== 'string' ||
    !reason.trim() ||
    typeof leave_address !== 'string' ||
    !leave_address.trim() ||
    typeof emergency_phone !== 'string' ||
    !emergency_phone.trim()
  ) {
    return NextResponse.json(
      { error: 'Lengkapi seluruh field wajib pengajuan cuti.' },
      { status: 400 }
    );
  }

  if (
    typeof is_half_day !== 'boolean' &&
    is_half_day !== undefined
  ) {
    return NextResponse.json(
      { error: 'Status cuti setengah hari tidak valid.' },
      { status: 400 }
    );
  }

  if (
    typeof handover_notes !== 'undefined' &&
    typeof handover_notes !== 'string'
  ) {
    return NextResponse.json(
      { error: 'Catatan handover harus berupa teks.' },
      { status: 400 }
    );
  }

  if (
    typeof attachment_url !== 'undefined' &&
    typeof attachment_url !== 'string'
  ) {
    return NextResponse.json(
      { error: 'Lampiran tidak valid.' },
      { status: 400 }
    );
  }

  const userIdNum = Number(session.id);
  const leaveTypeIdNum = Number(leave_type_id);

  const handoverIdNum = handover_user_id
    ? Number(handover_user_id)
    : null;

  if (
    !Number.isInteger(userIdNum) ||
    userIdNum <= 0 ||
    !Number.isInteger(leaveTypeIdNum) ||
    leaveTypeIdNum <= 0 ||
    (handoverIdNum !== null &&
      (!Number.isInteger(handoverIdNum) || handoverIdNum <= 0))
  ) {
    return NextResponse.json(
      { error: 'Data pengajuan tidak valid.' },
      { status: 400 }
    );
  }

  // 2. VALIDASI TANGGAL DAN TOTAL HARI
  const totalDays = calculateWorkingDays(
    start_date,
    end_date,
    Boolean(is_half_day)
  );

  if (totalDays === -1) {
    return NextResponse.json(
      {
        error:
          'Cuti setengah hari (0.5) harus menggunakan tanggal mulai dan selesai yang sama.',
      },
      { status: 400 }
    );
  }

  if (totalDays <= 0) {
    return NextResponse.json(
      {
        error:
          'Rentang tanggal tidak memiliki hari kerja. Sabtu dan Minggu tidak dihitung.',
      },
      { status: 400 }
    );
  }

  let client;
  let transactionStarted = false;

  try {
    client = await pool.connect();

    await client.query('BEGIN');
    transactionStarted = true;

    // 3. AMBIL DATA KARYAWAN
    const userRes = await client.query(
      `SELECT
          u.*,
          COALESCE(d_own.id, dm.division_id) AS division_id

       FROM users u

       LEFT JOIN divisions d_own
         ON d_own.leader_id = u.id

       LEFT JOIN division_members dm
         ON dm.user_id = u.id

       WHERE u.id = $1

       FOR UPDATE OF u`,
      [userIdNum]
    );

    const emp = userRes.rows[0];

    if (!emp) {
      throw new Error('Data karyawan tidak ditemukan.');
    }

    if (!emp.is_active) {
      throw new Error('Akun karyawan tidak aktif.');
    }

    if (emp.role === 'user' && !emp.division_id) {
      throw new Error(
        'Anda belum terdaftar pada divisi manapun. Hubungi Admin terlebih dahulu.'
      );
    }

    // 4. AMBIL KONFIGURASI JENIS CUTI
    const ltRes = await client.query(
      `SELECT *
       FROM leave_types
       WHERE id = $1
         AND is_active = TRUE
       FOR SHARE`,
      [leaveTypeIdNum]
    );

    const lt = ltRes.rows[0];

    if (!lt) {
      throw new Error(
        'Jenis cuti tidak valid atau sudah tidak aktif.'
      );
    }

    // 5. VALIDASI MASA KERJA
    const tenureMonths = getTenureMonths(emp.join_date);

    if (
      Number(lt.min_tenure_months) > 0 &&
      tenureMonths < Number(lt.min_tenure_months)
    ) {
      throw new Error(
        `Masa kerja Anda (${tenureMonths} bulan) belum memenuhi syarat minimal ${lt.min_tenure_months} bulan untuk ${lt.name}.`
      );
    }

    // 6. VALIDASI LAMPIRAN
    if (
      lt.requires_attachment &&
      (!attachment_url || !attachment_url.trim())
    ) {
      throw new Error(
        `${lt.name} wajib melampirkan dokumen atau surat keterangan.`
      );
    }

    // 7. VALIDASI ATURAN TANGGAL
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const startObj = new Date(`${start_date}T00:00:00`);
    const endObj = new Date(`${end_date}T00:00:00`);

    if (
      Number.isNaN(startObj.getTime()) ||
      Number.isNaN(endObj.getTime()) ||
      endObj < startObj
    ) {
      throw new Error('Tanggal pengajuan tidak valid.');
    }

    const diffDays = Math.round(
      (startObj - today) / (1000 * 60 * 60 * 24)
    );

    if (
      lt.min_days_notice !== null &&
      diffDays < Number(lt.min_days_notice)
    ) {
      throw new Error(
        `${lt.name} wajib diajukan minimal H-${lt.min_days_notice} sebelum tanggal mulai cuti.`
      );
    }

    if (
      lt.max_days_after !== null &&
      diffDays < -Number(lt.max_days_after)
    ) {
      throw new Error(
        `${lt.name} maksimal diajukan H+${lt.max_days_after} setelah tanggal mulai.`
      );
    }

    // 8. VALIDASI MAKSIMAL DURASI CUTI
    const maxQuota = Number(lt.default_quota);

    if (!Number.isFinite(maxQuota) || maxQuota < 0) {
      throw new Error(
        'Konfigurasi maksimal durasi cuti tidak valid.'
      );
    }

    if (maxQuota > 0 && totalDays > maxQuota) {
      throw new Error(
        `Pengajuan ${lt.name} maksimal ${maxQuota} hari kerja. Anda mengajukan ${totalDays} hari kerja.`
      );
    }

    // 9. VALIDASI BENTROK TANGGAL
    const overlapRes = await client.query(
      `SELECT request_code
       FROM leave_requests

       WHERE user_id = $1

         AND status IN (
           'Pending',
           'Approved by Leader',
           'Approved'
         )

         AND start_date <= $3
         AND end_date >= $2

       LIMIT 1`,
      [userIdNum, start_date, end_date]
    );

    if (overlapRes.rows.length > 0) {
      throw new Error(
        `Tanggal cuti bertabrakan dengan pengajuan ${overlapRes.rows[0].request_code}.`
      );
    }

    // 10. VALIDASI KUOTA TANPA MENGURANGI KUOTA
    if (lt.deducts_annual_quota) {
      const annualQuota = Number(emp.annual_quota);

      if (
        !Number.isFinite(annualQuota) ||
        annualQuota < totalDays
      ) {
        throw new Error(
          `Sisa kuota cuti tahunan Anda hanya ${annualQuota} hari. Pengajuan membutuhkan ${totalDays} hari.`
        );
      }

      // KUOTA TIDAK DIKURANGI DI SINI.
      // Pengurangan dilakukan setelah HRD menyetujui final.
    }

    // 11. SIMPAN PENGAJUAN DENGAN STATUS PENDING
    const reqCode = generateRequestCode();

    const inserted = await client.query(
      `INSERT INTO leave_requests (
          request_code,
          user_id,
          division_id,
          leave_type_id,
          is_half_day,
          start_date,
          end_date,
          total_days,
          reason,
          handover_user_id,
          handover_notes,
          attachment_url,
          leave_address,
          emergency_phone,
          status
       )

       VALUES (
          $1, $2, $3, $4, $5,
          $6, $7, $8, $9, $10,
          $11, $12, $13, $14, 'Pending'
       )

       RETURNING *`,
      [
        reqCode,
        userIdNum,
        emp.division_id,
        leaveTypeIdNum,
        Boolean(is_half_day),
        start_date,
        end_date,
        totalDays,
        reason.trim(),
        handoverIdNum,
        handover_notes || '',
        attachment_url || '',
        leave_address.trim(),
        emergency_phone.trim(),
      ]
    );

    // 12. VALIDASI HANDOVER HARUS SEDIVISI & NOTIFIKASI
    if (handoverIdNum) {
      if (handoverIdNum === userIdNum) {
        throw new Error('Anda tidak dapat menunjuk diri sendiri sebagai rekan handover.');
      }

      if (!emp.division_id) {
        throw new Error('Anda belum terdaftar pada divisi sehingga tidak dapat memilih rekan handover.');
      }

      const handoverRes = await client.query(
        `SELECT u.id
         FROM users u
         JOIN divisions d ON d.id = $1
         LEFT JOIN division_members dm ON dm.division_id = d.id AND dm.user_id = u.id
         WHERE u.id = $2
           AND u.is_active = TRUE
           AND (dm.user_id IS NOT NULL OR d.leader_id = u.id)
         LIMIT 1`,
        [Number(emp.division_id), handoverIdNum]
      );

      if (handoverRes.rows.length === 0) {
        throw new Error(
          'Rekan pengganti (handover) harus berasal dari divisi yang sama dan berstatus aktif.'
        );
      }

      await client.query(
        `INSERT INTO notifications (user_id, title, message, link)
         VALUES ($1, $2, $3, $4)`,
        [
          handoverIdNum,
          'Penunjukan Serah Terima Tugas (Handover)',
          `${emp.full_name} menunjuk Anda sebagai rekan pengganti untuk ${lt.name} (${start_date} s.d. ${end_date}).`,
          '/leaves',
        ]
      );
    }

    // 13. NOTIFIKASI KETUA DIVISI
    if (emp.role === 'user') {
      const leaderRes = await client.query(
        `SELECT leader_id
         FROM divisions
         WHERE id = $1`,
        [emp.division_id]
      );

      const leaderId = leaderRes.rows[0]?.leader_id;

      if (leaderId) {
        await client.query(
          `INSERT INTO notifications (
              user_id,
              title,
              message,
              link
           )
           VALUES ($1, $2, $3, $4)`,
          [
            leaderId,
            'Pengajuan Cuti Baru',
            `${emp.full_name} mengajukan ${lt.name} selama ${totalDays} hari. Menunggu persetujuan Anda.`,
            '/leaves'
          ]
        );
      }
    }

    // 14. COMMIT
    await client.query('COMMIT');
    transactionStarted = false;

    return NextResponse.json(
      {
        message: 'Pengajuan cuti berhasil dikirim.',
        data: inserted.rows[0],
        total_days: totalDays,
        max_quota: maxQuota,
        annual_quota_deducted: false,
        annual_quota_will_be_deducted_on_hrd_approval:
          Boolean(lt.deducts_annual_quota),
      },
      { status: 201 }
    );

  } catch (err) {
    if (transactionStarted && client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('POST rollback error:', rollbackError);
      }
    }

    console.error('POST leaves error:', err);

    return NextResponse.json(
      { error: err.message || 'Gagal mengajukan cuti.' },
      { status: 400 }
    );

  } finally {
    if (client) {
      client.release();
    }
  }
}
