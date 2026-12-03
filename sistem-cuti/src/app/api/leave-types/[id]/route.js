
import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

export async function PUT(request, { params }) {
  const admin = await getSessionUser();

  if (!admin || admin.role !== 'admin') {
    return NextResponse.json(
      { error: 'Forbidden' },
      { status: 403 }
    );
  }

  try {
    const { id } = await params;

    const {
      name,
      description,
      default_quota,
      min_days_notice,
      max_days_after,
      requires_attachment,
      deducts_annual_quota,
      min_tenure_months,
      is_active,
    } = await request.json();

    // Validasi nama jenis cuti
    if (!name?.trim()) {
      return NextResponse.json(
        { error: 'Nama jenis cuti wajib diisi.' },
        { status: 400 }
      );
    }

    // Validasi angka tidak boleh negatif
    const isValidNonNegative = (value) => {
      if (value === null || value === undefined || value === '') {
        return true;
      }

      const number = Number(value);

      return Number.isFinite(number) && number >= 0;
    };

    // Daftar input yang harus divalidasi
    const numericFields = [
      {
        name: 'Kuota Maksimal',
        value: default_quota,
      },
      {
        name: 'Min. Masa Kerja',
        value: min_tenure_months,
      },
      {
        name: 'Minimal Pengajuan',
        value: min_days_notice,
      },
      {
        name: 'Maksimal Setelah',
        value: max_days_after,
      },
    ];

    // Periksa semua input angka
    for (const field of numericFields) {
      if (!isValidNonNegative(field.value)) {
        return NextResponse.json(
          {
            error: `${field.name} tidak boleh bernilai negatif dan harus berupa angka yang valid.`,
          },
          { status: 400 }
        );
      }
    }

    // Update database
    const updated = await pool.query(
      `UPDATE leave_types
       SET name = $1,
           description = $2,
           default_quota = $3,
           min_days_notice = $4,
           max_days_after = $5,
           requires_attachment = $6,
           deducts_annual_quota = $7,
           min_tenure_months = $8,
           is_active = $9
       WHERE id = $10`,
      [
        name.trim(),
        description || '',
        Number(default_quota ?? 0),
        min_days_notice !== '' && min_days_notice !== null
          ? Number(min_days_notice)
          : null,
        max_days_after !== '' && max_days_after !== null
          ? Number(max_days_after)
          : null,
        Boolean(requires_attachment),
        Boolean(deducts_annual_quota),
        Number(min_tenure_months ?? 0),
        is_active !== undefined ? Boolean(is_active) : true,
        Number(id),
      ]
    );

    if (updated.rowCount === 0) {
      return NextResponse.json(
        { error: 'Jenis cuti tidak ditemukan.' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: 'Konfigurasi jenis cuti diperbarui.',
    });

  } catch (err) {
    console.error('Error update jenis cuti:', err);

    return NextResponse.json(
      { error: 'Terjadi kesalahan saat memperbarui jenis cuti.' },
      { status: 500 }
    );
  }
}
