
import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

// GET: Mengambil semua jenis cuti
export async function GET() {
  const user = await getSessionUser();

  if (!user) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    );
  }

  const res = await pool.query(
    'SELECT * FROM leave_types ORDER BY id ASC'
  );

  return NextResponse.json(res.rows);
}

// POST: Menambahkan jenis cuti baru
export async function POST(request) {
  const admin = await getSessionUser();

  if (!admin || admin.role !== 'admin') {
    return NextResponse.json(
      { error: 'Forbidden' },
      { status: 403 }
    );
  }

  try {
    const {
      name,
      description,
      default_quota,
      min_days_notice,
      max_days_after,
      requires_attachment,
      deducts_annual_quota,
      min_tenure_months,
    } = await request.json();

    // Validasi nama jenis cuti
    if (!name?.trim()) {
      return NextResponse.json(
        { error: 'Nama jenis cuti wajib diisi.' },
        { status: 400 }
      );
    }

    // Fungsi validasi angka tidak boleh negatif
    const isValidNonNegative = (value) => {
      if (value === null || value === '') return true;

      const number = Number(value);

      return (
        Number.isFinite(number) &&
        Number.isInteger(number) &&
        number >= 0
      );
    };

    // Validasi semua input angka
    const numericFields = [
      { name: 'Kuota Maksimal', value: default_quota },
      { name: 'Min. Masa Kerja', value: min_tenure_months },
      { name: 'Minimal Pengajuan', value: min_days_notice },
      { name: 'Maksimal Setelah', value: max_days_after },
    ];

    for (const field of numericFields) {
      if (!isValidNonNegative(field.value)) {
        return NextResponse.json(
          {
            error: `${field.name} harus berupa bilangan bulat dan tidak boleh negatif.`,
          },
          { status: 400 }
        );
      }
    }

    const code = `CUSTOM_${Date.now().toString().slice(-5)}`;

    const inserted = await pool.query(
      `INSERT INTO leave_types
       (
         name,
         code,
         description,
         default_quota,
         min_days_notice,
         max_days_after,
         requires_attachment,
         deducts_annual_quota,
         min_tenure_months
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        name.trim(),
        code,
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
      ]
    );

    return NextResponse.json(
      inserted.rows[0],
      { status: 201 }
    );

  } catch (err) {
    return NextResponse.json(
      { error: err.message },
      { status: 500 }
    );
  }
}
