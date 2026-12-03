const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');

function loadEnvFile(filename) {
  const envPath = path.resolve(__dirname, '..', filename);
  if (!fs.existsSync(envPath)) return;

  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;

    const key = trimmed.slice(0, eqIndex).trim();
    let val = trimmed.slice(eqIndex + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvFile('.env.local');
loadEnvFile('.env');

if (!process.env.DATABASE_URL) {
  console.error('Error: DATABASE_URL tidak ditemukan di .env.local atau .env');
  process.exit(1);
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const EMAIL_DOMAIN = 'perusahaan.co.id';

function buildUsernameFromName(fullName, idx) {
  const slug = fullName
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s.]/g, '')
    .replace(/\s+/g, '.');
  return `${slug}.${idx + 1}`;
}

function buildEmailFromUsername(username) {
  return `${username}@${EMAIL_DOMAIN}`;
}

async function seed() {
  const client = await pool.connect();
  try {
    const schemaPath = path.join(__dirname, 'schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    await client.query(schemaSql);

    await client.query('BEGIN');

    const defaultPassword = process.env.SEED_DEFAULT_PASSWORD || 'password123';
    const hashedPassword = await bcrypt.hash(defaultPassword, 10);

    // 1. Akun sistem & pimpinan divisi
    const coreUsers = [
      ['admin_utama', 'Rendra Wijaya', 'admin', '081100001001', 'Jl. Sudirman No. 1, Jakarta', '2022-01-10', 12.0],
      ['hrd_utama', 'Nadia Kusuma', 'hrd', '081100001002', 'Jl. Gatot Subroto No. 12, Jakarta', '2022-03-15', 12.0],
      ['ketua_it', 'Dimas Pratama', 'leader', '081100001003', 'Jl. Kemang Raya No. 8, Jakarta', '2023-02-01', 12.0],
      ['ketua_mkt', 'Sinta Maharani', 'leader', '081100001004', 'Jl. Tebet Barat No. 21, Jakarta', '2023-04-10', 12.0],
      ['ketua_ops', 'Hendra Gunawan', 'leader', '081100001005', 'Jl. Cikini Raya No. 44, Jakarta', '2023-01-20', 12.0],
    ].map(([username, fullName, role, phone, address, joinDate, quota]) => [
      username,
      buildEmailFromUsername(username),
      hashedPassword,
      fullName,
      role,
      phone,
      address,
      joinDate,
      quota,
    ]);

    // 2. 24 Karyawan (role = 'user')
    const employeeNames = [
      'Budi Santoso',
      'Ani Lestari',
      'Rudi Hartono',
      'Dewi Anggraini',
      'Fajar Nugroho',
      'Rina Marlina',
      'Agus Setiawan',
      'Maya Sari',
      'Doni Saputra',
      'Lina Wijaya',
      'Eko Prasetyo',
      'Tari Wulandari',
      'Yusuf Hidayat',
      'Nisa Rahmawati',
      'Bagas Aditya',
      'Putri Ramadhani',
      'Hafiz Maulana',
      'Sari Indah',
      'Gilang Permana',
      'Ayu Kartika',
      'Taufik Rahman',
      'Vina Melati',
      'Reza Pahlevi',
      'Citra Kirana',
    ];

    const streets = [
      'Jl. Melati No. 5, Depok',
      'Jl. Anggrek No. 19, Bekasi',
      'Jl. Mawar No. 3, Tangerang',
      'Jl. Kenanga No. 14, Jakarta Selatan',
      'Jl. Dahlia No. 27, Jakarta Timur',
      'Jl. Teratai No. 9, Jakarta Barat',
    ];

    const joinDates = [
      '2023-06-15',
      '2023-09-01',
      '2024-01-15',
      '2024-03-10',
      '2024-05-20',
      '2024-08-05',
      '2025-01-12',
      '2025-06-01',
      '2026-04-10',
      '2026-08-18',
    ];

    const employeeUsernames = [];
    const employeeRows = employeeNames.map((rawName, idx) => {
      const cleanName = rawName.trim();
      const num = idx + 1;
      const username = buildUsernameFromName(cleanName, idx);
      employeeUsernames.push(username);
      const email = buildEmailFromUsername(username);
      const phone = `08123456${String(1000 + num)}`;
      const address = streets[idx % streets.length];
      const joinDate = joinDates[idx % joinDates.length];
      const quota = 12.0;

      return [username, email, hashedPassword, cleanName, 'user', phone, address, joinDate, quota];
    });

    const allUsers = [...coreUsers, ...employeeRows];
    const userIds = {};

    for (const u of allUsers) {
      const res = await client.query(
        `INSERT INTO users (username, email, password, full_name, role, phone, address, join_date, annual_quota, initial_quota)
         VALUES ($1, $2, $3, $4, $5, $6, $7, COALESCE($8::date, (CURRENT_DATE - INTERVAL '4 months')::date), $9, $9)
         ON CONFLICT (username) DO UPDATE SET
           email = EXCLUDED.email,
           full_name = EXCLUDED.full_name,
           role = EXCLUDED.role,
           phone = EXCLUDED.phone,
           address = EXCLUDED.address
         RETURNING id, username`,
        u
      );
      userIds[res.rows[0].username] = res.rows[0].id;
    }

    // 3. Divisi & keanggotaan (8 karyawan per divisi)
    const divisionsData = [
      {
        name: 'Teknologi Informasi (IT)',
        description: 'Pengembangan aplikasi, infrastruktur cloud, dan keamanan data',
        leaderId: userIds.ketua_it,
        startIdx: 0,
        endIdx: 7,
      },
      {
        name: 'Pemasaran & Kreatif',
        description: 'Strategi pemasaran digital, branding, dan komunikasi publik',
        leaderId: userIds.ketua_mkt,
        startIdx: 8,
        endIdx: 15,
      },
      {
        name: 'Operasional & Umum',
        description: 'Operasional harian, logistik, pengadaan, dan administrasi kantor',
        leaderId: userIds.ketua_ops,
        startIdx: 16,
        endIdx: 23,
      },
    ];

    for (const div of divisionsData) {
      const existingDiv = await client.query(
        `SELECT id FROM divisions WHERE name = $1`,
        [div.name]
      );

      let divisionId;
      if (existingDiv.rows.length > 0) {
        divisionId = existingDiv.rows[0].id;
        await client.query(
          `UPDATE divisions SET description = $1, leader_id = $2 WHERE id = $3`,
          [div.description, div.leaderId, divisionId]
        );
      } else {
        const insertedDiv = await client.query(
          `INSERT INTO divisions (name, description, leader_id)
           VALUES ($1, $2, $3)
           RETURNING id`,
          [div.name, div.description, div.leaderId]
        );
        divisionId = insertedDiv.rows[0].id;
      }

      for (let i = div.startIdx; i <= div.endIdx; i++) {
        const empUsername = employeeUsernames[i];
        const empId = userIds[empUsername];
        if (!empId) continue;

        const existingMember = await client.query(
          `SELECT 1 FROM division_members WHERE division_id = $1 AND user_id = $2`,
          [divisionId, empId]
        );
        if (existingMember.rows.length === 0) {
          await client.query(
            `INSERT INTO division_members (division_id, user_id) VALUES ($1, $2)`,
            [divisionId, empId]
          );
        }
      }
    }

    // 4. Jenis cuti
    const leaveTypes = [
      ['Cuti Tahunan', 'ANNUAL', 'Hak cuti tahunan 12 hari kerja per tahun (tidak termasuk Sabtu & Minggu).', 12.0, 3, null, false, true, 12],
      ['Cuti Sakit', 'SICK', 'Cuti karena gangguan kesehatan dengan wajib melampirkan surat keterangan dokter.', 0.0, null, 3, true, false, 0],
      ['Cuti Menikah', 'MARRIAGE', 'Cuti khusus pernikahan karyawan dengan lampiran undangan/buku nikah.', 3.0, 7, null, true, false, 0],
      ['Cuti Melahirkan', 'MATERNITY', 'Cuti melahirkan dengan surat keterangan dokter/bidan.', 90.0, 14, null, true, false, 0],
      ['Cuti Duka', 'BEREAVEMENT', 'Cuti duka cita keluarga inti.', 2.0, 0, 2, false, false, 0],
    ];

    for (const lt of leaveTypes) {
      await client.query(
        `INSERT INTO leave_types
         (name, code, description, default_quota, min_days_notice, max_days_after, requires_attachment, deducts_annual_quota, min_tenure_months)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (code) DO NOTHING`,
        lt
      );
    }

    await client.query('COMMIT');
    console.log(`Seed database berhasil! Total karyawan (user): ${employeeRows.length} orang.`);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Gagal menjalankan seed database:', err);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

seed();