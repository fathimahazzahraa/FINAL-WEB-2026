import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

export async function PATCH(request, { params }) {
  const session = await getSessionUser();

  if (!session) {
    return NextResponse.json(
      { error: 'Silakan login terlebih dahulu.' },
      { status: 401 }
    );
  }

  const { id } = await params;
  const requestId = Number(id);

  if (!Number.isInteger(requestId) || requestId <= 0) {
    return NextResponse.json(
      { error: 'ID pengajuan tidak valid.' },
      { status: 400 }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Format data tidak valid.' },
      { status: 400 }
    );
  }

  const { action, notes = '' } = body;

  const validActions = [
    'leader_approve',
    'leader_reject',
    'hrd_approve',
    'hrd_reject',
    'cancel',
  ];

  if (!validActions.includes(action)) {
    return NextResponse.json(
      { error: 'Tindakan tidak valid.' },
      { status: 400 }
    );
  }

  if (typeof notes !== 'string' || notes.length > 2000) {
    return NextResponse.json(
      { error: 'Catatan maksimal 2000 karakter.' },
      { status: 400 }
    );
  }

  const cleanNotes = notes.trim();

  if (
    ['leader_reject', 'hrd_reject', 'cancel'].includes(action) &&
    !cleanNotes
  ) {
    const label =
      action === 'cancel' ? 'Alasan pembatalan' : 'Alasan penolakan';
    return NextResponse.json(
      { error: `${label} wajib diisi.` },
      { status: 400 }
    );
  }

  const client = await pool.connect();
  let transactionStarted = false;

  try {
    await client.query('BEGIN');
    transactionStarted = true;

    const result = await client.query(
      `SELECT
          lr.*,
          u.full_name AS employee_name,
          u.role AS employee_role,
          u.annual_quota AS employee_quota,
          d.leader_id,
          lt.name AS leave_type_name,
          lt.deducts_annual_quota
       FROM leave_requests lr
       JOIN users u ON u.id = lr.user_id
       LEFT JOIN divisions d ON d.id = lr.division_id
       JOIN leave_types lt ON lt.id = lr.leave_type_id
       WHERE lr.id = $1
       FOR UPDATE OF lr`,
      [requestId]
    );

    if (result.rows.length === 0) {
      const err = new Error('Pengajuan cuti tidak ditemukan.');
      err.statusCode = 404;
      throw err;
    }

    const leave = result.rows[0];

    // 1. PEMBATALAN OLEH PENGAJU
    if (action === 'cancel') {
      if (Number(leave.user_id) !== Number(session.id)) {
        const err = new Error('Anda tidak berhak membatalkan pengajuan ini.');
        err.statusCode = 403;
        throw err;
      }

      if (leave.status !== 'Pending') {
        const err = new Error(
          'Hanya pengajuan berstatus Pending yang dapat dibatalkan.'
        );
        err.statusCode = 409;
        throw err;
      }

      await client.query(
        `UPDATE leave_requests
         SET
           status = 'Cancelled',
           cancellation_reason = $1,
           updated_at = CURRENT_TIMESTAMP
         WHERE id = $2`,
        [cleanNotes, requestId]
      );

      await client.query('COMMIT');
      transactionStarted = false;

      return NextResponse.json({
        success: true,
        message: 'Pengajuan cuti berhasil dibatalkan.',
      });
    }

    // 2. PERSETUJUAN / PENOLAKAN KETUA DIVISI (TAHAP 1)
    if (['leader_approve', 'leader_reject'].includes(action)) {
      if (session.role !== 'leader') {
        const err = new Error(
          'Hanya Ketua Divisi yang dapat melakukan verifikasi tahap ini.'
        );
        err.statusCode = 403;
        throw err;
      }

      if (Number(leave.leader_id) !== Number(session.id)) {
        const err = new Error(
          'Anda tidak berwenang memproses pengajuan di luar divisi Anda.'
        );
        err.statusCode = 403;
        throw err;
      }

      if (leave.employee_role !== 'user') {
        const err = new Error(
          'Pengajuan ini bukan antrean persetujuan Ketua Divisi.'
        );
        err.statusCode = 400;
        throw err;
      }

      if (leave.status !== 'Pending') {
        const err = new Error('Pengajuan ini sudah diproses sebelumnya.');
        err.statusCode = 409;
        throw err;
      }

      const approved = action === 'leader_approve';
      const newStatus = approved ? 'Approved by Leader' : 'Rejected';

      await client.query(
        `UPDATE leave_requests
         SET
           status = $1,
           leader_approver_id = $2,
           leader_approved_at = CURRENT_TIMESTAMP,
           leader_notes = $3,
           rejection_reason = CASE
             WHEN $4 = 'Rejected' THEN $3
             ELSE rejection_reason
           END,
           updated_at = CURRENT_TIMESTAMP
         WHERE id = $5`,
        [
          newStatus,
          Number(session.id),
          cleanNotes || null,
          newStatus,
          requestId,
        ]
      );

      await client.query(
        `INSERT INTO notifications (user_id, title, message, link)
         VALUES ($1, $2, $3, $4)`,
        [
          leave.user_id,
          approved
            ? 'Pengajuan Cuti Disetujui Ketua Divisi'
            : 'Pengajuan Cuti Ditolak Ketua Divisi',
          approved
            ? `Pengajuan cuti ${leave.request_code} telah disetujui Ketua Divisi dan diteruskan ke HRD.`
            : `Pengajuan cuti ${leave.request_code} ditolak Ketua Divisi. Alasan: ${cleanNotes}`,
          '/leaves',
        ]
      );

      if (approved) {
        const hrdRes = await client.query(
          `SELECT id FROM users WHERE role = 'hrd' AND is_active = TRUE`
        );
        for (const hrd of hrdRes.rows) {
          await client.query(
            `INSERT INTO notifications (user_id, title, message, link)
             VALUES ($1, $2, $3, $4)`,
            [
              hrd.id,
              'Pengajuan Cuti Menunggu Persetujuan HRD',
              `Pengajuan ${leave.request_code} dari ${leave.employee_name} telah disetujui Ketua Divisi dan menunggu persetujuan final HRD.`,
              '/approvals/hrd',
            ]
          );
        }
      }

      await client.query('COMMIT');
      transactionStarted = false;

      return NextResponse.json({
        success: true,
        message: approved
          ? 'Pengajuan disetujui dan diteruskan ke HRD.'
          : 'Pengajuan cuti ditolak.',
      });
    }

    // 3. PERSETUJUAN / PENOLAKAN FINAL HRD (TAHAP 2)
    if (['hrd_approve', 'hrd_reject'].includes(action)) {
      if (session.role !== 'hrd') {
        const err = new Error(
          'Hanya HRD yang dapat memberikan persetujuan final.'
        );
        err.statusCode = 403;
        throw err;
      }

      const eligible =
        leave.status === 'Approved by Leader' ||
        (leave.status === 'Pending' && leave.employee_role === 'leader');

      if (!eligible) {
        const err = new Error(
          'Pengajuan belum memenuhi syarat persetujuan HRD atau sudah diproses.'
        );
        err.statusCode = 409;
        throw err;
      }

      if (action === 'hrd_reject') {
        await client.query(
          `UPDATE leave_requests
           SET
             status = 'Rejected',
             hrd_approver_id = $1,
             hrd_approved_at = CURRENT_TIMESTAMP,
             hrd_notes = $2,
             rejection_reason = $2,
             updated_at = CURRENT_TIMESTAMP
           WHERE id = $3`,
          [Number(session.id), cleanNotes, requestId]
        );

        await client.query(
          `INSERT INTO notifications (user_id, title, message, link)
           VALUES ($1, $2, $3, $4)`,
          [
            leave.user_id,
            'Pengajuan Cuti Ditolak HRD',
            `Pengajuan cuti ${leave.request_code} ditolak oleh HRD. Alasan: ${cleanNotes}`,
            '/leaves',
          ]
        );

        await client.query('COMMIT');
        transactionStarted = false;

        return NextResponse.json({
          success: true,
          message: 'Pengajuan cuti berhasil ditolak oleh HRD.',
        });
      }

      // action === 'hrd_approve'
      const totalDays = Number(leave.total_days);
      if (!Number.isFinite(totalDays) || totalDays <= 0) {
        const err = new Error('Total hari cuti tidak valid.');
        err.statusCode = 400;
        throw err;
      }

      let quotaDeducted = 0;

      if (leave.deducts_annual_quota) {
        const userRes = await client.query(
          `SELECT id, annual_quota FROM users WHERE id = $1 FOR UPDATE`,
          [leave.user_id]
        );
        const employee = userRes.rows[0];
        if (!employee) {
          const err = new Error('Data karyawan tidak ditemukan.');
          err.statusCode = 404;
          throw err;
        }

        const currentQuota = Number(employee.annual_quota);
        if (!Number.isFinite(currentQuota) || currentQuota < totalDays) {
          const err = new Error(
            `Kuota cuti tahunan tidak mencukupi. Sisa kuota: ${currentQuota} hari, dibutuhkan: ${totalDays} hari.`
          );
          err.statusCode = 409;
          throw err;
        }

        const quotaUpdate = await client.query(
          `UPDATE users
           SET annual_quota = annual_quota - $1,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $2 AND annual_quota >= $1
           RETURNING annual_quota`,
          [totalDays, leave.user_id]
        );

        if (quotaUpdate.rows.length === 0) {
          const err = new Error('Gagal memotong kuota cuti tahunan.');
          err.statusCode = 409;
          throw err;
        }

        quotaDeducted = totalDays;
      }

      await client.query(
        `UPDATE leave_requests
         SET
           status = 'Approved',
           hrd_approver_id = $1,
           hrd_approved_at = CURRENT_TIMESTAMP,
           hrd_notes = $2,
           updated_at = CURRENT_TIMESTAMP
         WHERE id = $3`,
        [
          Number(session.id),
          cleanNotes || 'Disetujui final oleh HRD.',
          requestId,
        ]
      );

      await client.query(
        `INSERT INTO notifications (user_id, title, message, link)
         VALUES ($1, $2, $3, $4)`,
        [
          leave.user_id,
          'Pengajuan Cuti Disetujui HRD',
          `Pengajuan cuti ${leave.request_code} (${leave.leave_type_name}) telah disetujui final oleh HRD (${totalDays} hari). ${
            quotaDeducted > 0
              ? `Kuota tahunan dikurangi ${quotaDeducted} hari.`
              : 'Tidak memotong kuota tahunan.'
          }`,
          '/leaves',
        ]
      );

      await client.query('COMMIT');
      transactionStarted = false;

      return NextResponse.json({
        success: true,
        message: 'Pengajuan cuti berhasil disetujui final oleh HRD.',
        quota_deducted: quotaDeducted,
      });
    }
  } catch (err) {
    if (transactionStarted) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('PATCH leaves rollback error:', rollbackError);
      }
    }

    console.error('PATCH leaves error:', err);
    return NextResponse.json(
      { error: err.message || 'Gagal memproses pengajuan cuti.' },
      { status: err.statusCode || 500 }
    );
  } finally {
    client.release();
  }
}