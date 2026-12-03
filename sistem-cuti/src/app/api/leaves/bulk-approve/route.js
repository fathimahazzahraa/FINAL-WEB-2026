
import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

// =========================================
// POST: PERSETUJUAN FINAL HRD
// KUOTA DIKURANGI HANYA DI SINI
// =========================================
export async function POST(request) {
  const session = await getSessionUser();

  if (!session) {
    return NextResponse.json(
      { error: 'Silakan login terlebih dahulu.' },
      { status: 401 }
    );
  }

  if (session.role !== 'hrd') {
    return NextResponse.json(
      { error: 'Hanya HRD yang dapat menyetujui pengajuan cuti.' },
      { status: 403 }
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

  const { ids, notes = '' } = body;

  // 1. VALIDASI INPUT
  if (!Array.isArray(ids) || ids.length === 0) {
    return NextResponse.json(
      { error: 'Pilih minimal satu pengajuan cuti.' },
      { status: 400 }
    );
  }

  if (ids.length > 100) {
    return NextResponse.json(
      { error: 'Maksimal 100 pengajuan dalam satu proses.' },
      { status: 400 }
    );
  }

  if (typeof notes !== 'string' || notes.length > 2000) {
    return NextResponse.json(
      { error: 'Catatan HRD tidak valid.' },
      { status: 400 }
    );
  }

  const cleanNotes = notes.trim();

  const leaveIds = [...new Set(ids.map(Number))];

  if (
    leaveIds.some(
      id => !Number.isInteger(id) || id <= 0
    )
  ) {
    return NextResponse.json(
      { error: 'Terdapat ID pengajuan yang tidak valid.' },
      { status: 400 }
    );
  }

  // Urutkan ID untuk mengurangi risiko deadlock.
  leaveIds.sort((a, b) => a - b);

  const client = await pool.connect();
  let transactionStarted = false;

  try {
    await client.query('BEGIN');
    transactionStarted = true;

    let approvedCount = 0;
    let deductedQuotaTotal = 0;

    const approved = [];
    const skipped = [];

    // 2. PROSES SETIAP PENGAJUAN
    for (const leaveId of leaveIds) {
      // Ambil data dan kunci pengajuan.
      const res = await client.query(
        `SELECT
            lr.*,
            u.role AS applicant_role,
            lt.name AS leave_type_name,
            lt.deducts_annual_quota

         FROM leave_requests lr

         JOIN users u
           ON u.id = lr.user_id

         JOIN leave_types lt
           ON lt.id = lr.leave_type_id

         WHERE lr.id = $1

         FOR UPDATE OF lr`,
        [leaveId]
      );

      const leave = res.rows[0];

      if (!leave) {
        skipped.push({
          id: leaveId,
          reason: 'Pengajuan tidak ditemukan.'
        });

        continue;
      }

      // 3. VALIDASI STATUS DAN ROLE
      const eligible =
        leave.status === 'Approved by Leader' ||
        (
          leave.status === 'Pending' &&
          leave.applicant_role === 'leader'
        );

      if (!eligible) {
        skipped.push({
          id: leaveId,
          reason:
            'Pengajuan belum memenuhi persyaratan persetujuan HRD atau sudah diproses.'
        });

        continue;
      }

      // 4. VALIDASI TOTAL HARI
      const totalDays = Number(leave.total_days);

      if (
        !Number.isFinite(totalDays) ||
        totalDays <= 0
      ) {
        skipped.push({
          id: leaveId,
          reason: 'Total hari cuti tidak valid.'
        });

        continue;
      }

      let quotaDeducted = 0;

      // 5. PENGURANGAN KUOTA FINAL
      if (leave.deducts_annual_quota) {
        // Kunci data karyawan.
        const userRes = await client.query(
          `SELECT
              id,
              annual_quota

           FROM users

           WHERE id = $1

           FOR UPDATE`,
          [leave.user_id]
        );

        const employee = userRes.rows[0];

        if (!employee) {
          skipped.push({
            id: leaveId,
            reason: 'Data karyawan tidak ditemukan.'
          });

          continue;
        }

        const currentQuota = Number(
          employee.annual_quota
        );

        if (
          !Number.isFinite(currentQuota) ||
          currentQuota < totalDays
        ) {
          skipped.push({
            id: leaveId,
            reason:
              `Kuota tidak mencukupi. Sisa kuota: ${
                Number.isFinite(currentQuota)
                  ? currentQuota
                  : 0
              } hari. Kebutuhan: ${totalDays} hari.`
          });

          continue;
        }

        // KURANGI KUOTA TAHUNAN
        const quotaUpdate = await client.query(
          `UPDATE users

           SET
             annual_quota = annual_quota - $1,
             updated_at = CURRENT_TIMESTAMP

           WHERE id = $2
             AND annual_quota >= $1

           RETURNING annual_quota`,
          [totalDays, leave.user_id]
        );

        if (quotaUpdate.rows.length === 0) {
          skipped.push({
            id: leaveId,
            reason: 'Gagal memperbarui kuota cuti.'
          });

          continue;
        }

        quotaDeducted = totalDays;
        deductedQuotaTotal += totalDays;
      }

      // 6. UPDATE STATUS MENJADI APPROVED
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
          leaveId
        ]
      );

      // 7. NOTIFIKASI KARYAWAN
      await client.query(
        `INSERT INTO notifications (
            user_id,
            title,
            message,
            link
         )

         VALUES ($1, $2, $3, $4)`,
        [
          leave.user_id,
          'Pengajuan Cuti Disetujui HRD',

          `Pengajuan cuti ${leave.request_code} (${leave.leave_type_name}) telah disetujui final oleh HRD. Total cuti: ${totalDays} hari. ${
            quotaDeducted > 0
              ? `Kuota tahunan telah dikurangi ${quotaDeducted} hari.`
              : 'Kuota tahunan tidak dipotong untuk jenis cuti ini.'
          }`,

          '/leaves'
        ]
      );

      approvedCount++;

      approved.push({
        id: leaveId,
        request_code: leave.request_code,
        status: 'Approved',
        total_days: totalDays,
        quota_deducted: quotaDeducted
      });
    }

    // 8. COMMIT TRANSAKSI
    await client.query('COMMIT');
    transactionStarted = false;

    return NextResponse.json({
      success: true,

      message:
        `${approvedCount} pengajuan cuti berhasil disetujui final oleh HRD.`,

      approved_count: approvedCount,

      skipped_count: skipped.length,

      total_quota_deducted: deductedQuotaTotal,

      approved,

      skipped
    });

  } catch (err) {
    if (transactionStarted) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error(
          'HRD rollback error:',
          rollbackError
        );
      }
    }

    console.error('HRD bulk approval error:', err);

    return NextResponse.json(
      {
        error:
          err.message ||
          'Gagal memproses persetujuan HRD.'
      },
      { status: 500 }
    );

  } finally {
    client.release();
  }
}
