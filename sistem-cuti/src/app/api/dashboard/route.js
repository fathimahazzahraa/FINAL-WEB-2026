import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userIdNum = Number(user.id);

    if (user.role === 'admin') {
      const activeRes = await pool.query(
        `SELECT COUNT(*)::int AS count FROM users WHERE is_active = TRUE AND role != 'admin'`
      );
      const inactiveRes = await pool.query(
        `SELECT COUNT(*)::int AS count FROM users WHERE is_active = FALSE`
      );
      const monthReqRes = await pool.query(
        `SELECT COUNT(*)::int AS count
         FROM leave_requests
         WHERE DATE_TRUNC('month', request_date) = DATE_TRUNC('month', CURRENT_DATE)`
      );
      const pendingRes = await pool.query(
        `SELECT COUNT(*)::int AS count
         FROM leave_requests
         WHERE status IN ('Pending', 'Approved by Leader')`
      );
      const divRes = await pool.query(`SELECT COUNT(*)::int AS count FROM divisions`);
      const ineligibleRes = await pool.query(
        `SELECT id, full_name, username, role, join_date
         FROM users
         WHERE role IN ('user', 'leader') AND join_date > CURRENT_DATE - INTERVAL '1 year'
         ORDER BY join_date DESC`
      );

      return NextResponse.json({
        activeEmployees: activeRes.rows[0].count,
        inactiveEmployees: inactiveRes.rows[0].count,
        monthlyRequests: monthReqRes.rows[0].count,
        pendingApprovals: pendingRes.rows[0].count,
        totalDivisions: divRes.rows[0].count,
        ineligibleUsers: ineligibleRes.rows,
      });
    }

    if (user.role === 'user') {
      const profileRes = await pool.query(
        `SELECT u.annual_quota, u.initial_quota, d.name AS division_name, ldr.full_name AS leader_name
         FROM users u
         LEFT JOIN division_members dm ON dm.user_id = u.id
         LEFT JOIN divisions d ON d.id = dm.division_id
         LEFT JOIN users ldr ON ldr.id = d.leader_id
         WHERE u.id = $1`,
        [userIdNum]
      );
      const sickRes = await pool.query(
        `SELECT COUNT(*)::int AS count
         FROM leave_requests lr
         JOIN leave_types lt ON lt.id = lr.leave_type_id
         WHERE lr.user_id = $1 AND lt.code = 'SICK'`,
        [userIdNum]
      );
      const totalRes = await pool.query(
        `SELECT COUNT(*)::int AS count FROM leave_requests WHERE user_id = $1`,
        [userIdNum]
      );

      return NextResponse.json({
        profile: profileRes.rows[0],
        sickCount: sickRes.rows[0].count,
        totalRequests: totalRes.rows[0].count,
      });
    }

    if (user.role === 'leader') {
      const divRes = await pool.query(
        'SELECT * FROM divisions WHERE leader_id = $1',
        [userIdNum]
      );
      const div = divRes.rows[0];
      if (!div) {
        return NextResponse.json({
          division: null,
          totalIncoming: 0,
          pendingCount: 0,
          members: [],
          onLeaveThisWeek: [],
        });
      }

      const divIdNum = Number(div.id);

      const totalRes = await pool.query(
        `SELECT COUNT(*)::int AS count
         FROM leave_requests lr
         JOIN users u ON u.id = lr.user_id
         WHERE lr.division_id = $1 AND u.role = 'user'`,
        [divIdNum]
      );
      const pendingRes = await pool.query(
        `SELECT COUNT(*)::int AS count
         FROM leave_requests lr
         JOIN users u ON u.id = lr.user_id
         WHERE lr.division_id = $1 AND u.role = 'user' AND lr.status = 'Pending'`,
        [divIdNum]
      );
      const membersRes = await pool.query(
        `SELECT u.id, u.full_name, u.email, u.annual_quota, u.is_active
         FROM division_members dm
         JOIN users u ON u.id = dm.user_id
         WHERE dm.division_id = $1
         ORDER BY u.full_name ASC`,
        [divIdNum]
      );
      const weekLeaveRes = await pool.query(
        `SELECT lr.id, u.full_name, lt.name AS leave_type_name, lr.start_date, lr.end_date, lr.total_days
         FROM leave_requests lr
         JOIN users u ON u.id = lr.user_id
         JOIN leave_types lt ON lt.id = lr.leave_type_id
         WHERE lr.division_id = $1
           AND u.role = 'user'
           AND lr.status = 'Approved'
           AND lr.start_date <= CURRENT_DATE + INTERVAL '7 days'
           AND lr.end_date >= CURRENT_DATE
         ORDER BY lr.start_date ASC`,
        [divIdNum]
      );

      return NextResponse.json({
        division: div,
        totalIncoming: totalRes.rows[0].count,
        pendingCount: pendingRes.rows[0].count,
        members: membersRes.rows,
        onLeaveThisWeek: weekLeaveRes.rows,
      });
    }

    if (user.role === 'hrd') {
      const monthReqRes = await pool.query(
        `SELECT COUNT(*)::int AS count
         FROM leave_requests
         WHERE DATE_TRUNC('month', request_date) = DATE_TRUNC('month', CURRENT_DATE)`
      );
      const pendingFinalRes = await pool.query(
        `SELECT COUNT(*)::int AS count
         FROM leave_requests lr
         JOIN users u ON u.id = lr.user_id
         WHERE lr.status = 'Approved by Leader' OR (lr.status = 'Pending' AND u.role = 'leader')`
      );
      const onLeaveMonthRes = await pool.query(
        `SELECT lr.id, u.full_name, d.name AS division_name, lt.name AS leave_type_name, lr.start_date, lr.end_date, lr.total_days
         FROM leave_requests lr
         JOIN users u ON u.id = lr.user_id
         JOIN leave_types lt ON lt.id = lr.leave_type_id
         LEFT JOIN divisions d ON d.id = lr.division_id
         WHERE lr.status = 'Approved'
           AND DATE_TRUNC('month', lr.start_date) <= DATE_TRUNC('month', CURRENT_DATE)
           AND DATE_TRUNC('month', lr.end_date) >= DATE_TRUNC('month', CURRENT_DATE)
         ORDER BY lr.start_date ASC`
      );
      const divisionsRes = await pool.query(
        `SELECT d.id, d.name, u.full_name AS leader_name, COUNT(dm.id)::int AS member_count
         FROM divisions d
         JOIN users u ON u.id = d.leader_id
         LEFT JOIN division_members dm ON dm.division_id = d.id
         GROUP BY d.id, u.full_name
         ORDER BY d.name ASC`
      );

      return NextResponse.json({
        monthlyRequests: monthReqRes.rows[0].count,
        pendingFinal: pendingFinalRes.rows[0].count,
        onLeaveThisMonth: onLeaveMonthRes.rows,
        divisions: divisionsRes.rows,
      });
    }

    return NextResponse.json({});
  } catch (err) {
    console.error('GET /api/dashboard error:', err);
    return NextResponse.json(
      { error: 'Gagal memuat data dashboard.' },
      { status: 500 }
    );
  }
}