'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Users,
  Calendar,
  Clock,
  Building2,
  AlertCircle,
  HeartPulse,
  FileCheck,
  CalendarPlus,
  CheckSquare,
  ArrowRight,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import Navbar from '@/components/Navbar';
import { fetchSessionUser, parseSafeJson } from '@/lib/clientauth';

export default function DashboardPage() {
  const [user, setUser] = useState(null);
  const [data, setData] = useState(null);
  const [pageError, setPageError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      const { user: currentUser, error, redirecting } = await fetchSessionUser();
      if (!active || redirecting) return;

      if (error || !currentUser) {
        setPageError(error || 'Gagal memuat sesi pengguna.');
        return;
      }
      setUser(currentUser);

      try {
        const dashRes = await fetch('/api/dashboard', { cache: 'no-store' });
        const dashData = await parseSafeJson(dashRes);
        if (!active) return;

        if (!dashRes.ok) {
          setPageError(dashData.error || 'Gagal memuat data dashboard.');
          return;
        }
        setData(dashData);
      } catch {
        if (active) setPageError('Gagal mengambil data statistik dashboard.');
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const roleLabels = {
    admin: 'Administrator',
    user: 'Karyawan',
    leader: 'Ketua Divisi',
    hrd: 'HRD',
  };

  if (pageError) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white border border-rose-200 rounded-2xl p-6 max-w-md w-full space-y-4 text-center shadow-sm">
          <div className="text-rose-600 font-bold text-base">Gagal Memuat Dashboard</div>
          <p className="text-xs text-slate-600">{pageError}</p>
          <div className="flex justify-center gap-2">
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
            >
              Coba Lagi
            </button>
            <Link href="/login" className="px-4 py-2 rounded-xl border text-xs font-semibold text-slate-700">
              Ke Halaman Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!user || !data) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">Memuat dashboard...</div>;
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-12">
      <Navbar user={user} />

      <main className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6 animate-fade-in">
        {/* Header Halaman Senada dengan Leave Types */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-extrabold text-slate-900">
                Selamat Datang, {user.full_name}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-100">
                {roleLabels[user.role] || user.role.toUpperCase()}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Ringkasan aktivitas cuti, kuota, dan status kepegawaian terkini.
            </p>
          </div>

          {['user', 'leader'].includes(user.role) && (
            <Link
              href="/leaves/new"
              className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-sm transition self-start"
            >
              <CalendarPlus size={16} /> Ajukan Cuti Baru
            </Link>
          )}
        </div>

        {/* 1. DASHBOARD ADMIN */}
        {user.role === 'admin' && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">Karyawan Aktif</span>
                  <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <Users size={18} />
                  </div>
                </div>
                <div className="text-2xl font-extrabold text-slate-900 mt-3">
                  {data.activeEmployees}{' '}
                  <span className="text-xs font-medium text-slate-400">/ {data.inactiveEmployees} nonaktif</span>
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">Pengajuan Bulan Ini</span>
                  <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                    <Calendar size={18} />
                  </div>
                </div>
                <div className="text-2xl font-extrabold text-slate-900 mt-3">{data.monthlyRequests}</div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">Pending Approval</span>
                  <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                    <Clock size={18} />
                  </div>
                </div>
                <div className="text-2xl font-extrabold text-amber-600 mt-3">{data.pendingApprovals}</div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">Total Divisi</span>
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <Building2 size={18} />
                  </div>
                </div>
                <div className="text-2xl font-extrabold text-slate-900 mt-3">{data.totalDivisions}</div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                    <AlertCircle size={16} />
                  </div>
                  <div>
                    <h2 className="font-bold text-sm text-slate-900">
                      Karyawan Masa Kerja Kurang dari 1 Tahun
                    </h2>
                    <p className="text-[11px] text-slate-500">Belum memenuhi syarat minimal 12 bulan untuk Cuti Tahunan</p>
                  </div>
                </div>
                <Link
                  href="/admin/users?tenure=lt1"
                  className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-700 self-start sm:self-auto"
                >
                  Kelola Pengguna <ArrowRight size={13} />
                </Link>
              </div>

              {data.ineligibleUsers?.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  Seluruh karyawan sudah memiliki masa kerja minimal 1 tahun.
                </div>
              ) : (
                <>
                  {/* Tabel Desktop Tanpa Scroll Samping */}
                  <div className="hidden md:block">
                    <table className="w-full text-sm text-left table-fixed">
                      <thead className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <tr>
                          <th className="py-3.5 px-5 w-[38%]">Nama Lengkap</th>
                          <th className="py-3.5 px-4 w-[24%]">Username</th>
                          <th className="py-3.5 px-4 w-[18%] text-center">Role</th>
                          <th className="py-3.5 px-5 w-[20%] text-right">Tanggal Bergabung</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.ineligibleUsers.map((u) => (
                          <tr key={u.id} className="hover:bg-slate-50/80 transition">
                            <td className="py-3.5 px-5 font-bold text-slate-900 truncate">{u.full_name}</td>
                            <td className="py-3.5 px-4 text-xs text-slate-500 font-mono truncate">{u.username}</td>
                            <td className="py-3.5 px-4 text-center">
                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-slate-100 text-slate-700">
                                {u.role}
                              </span>
                            </td>
                            <td className="py-3.5 px-5 text-right">
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 text-xs font-semibold">
                                <Calendar size={12} />
                                {u.join_date?.slice(0, 10)}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Tampilan Mobile */}
                  <div className="md:hidden divide-y divide-slate-100">
                    {data.ineligibleUsers.map((u) => (
                      <div key={u.id} className="p-4 flex items-center justify-between gap-3">
                        <div>
                          <div className="font-bold text-sm text-slate-900">{u.full_name}</div>
                          <div className="text-xs text-slate-500 mt-0.5">@{u.username} • {u.role.toUpperCase()}</div>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 text-[11px] font-semibold shrink-0">
                          {u.join_date?.slice(0, 10)}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </>
        )}

        {/* 2. DASHBOARD USER (KARYAWAN) */}
        {user.role === 'user' && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">Sisa Kuota Tahunan</span>
                  <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <Calendar size={18} />
                  </div>
                </div>
                <div className="text-2xl font-extrabold text-indigo-600 mt-3">
                  {Number(data.profile?.annual_quota ?? 0)}{' '}
                  <span className="text-xs font-medium text-slate-400">
                    / {Number(data.profile?.initial_quota ?? 12)} hari
                  </span>
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">Cuti Sakit Diajukan</span>
                  <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                    <HeartPulse size={18} />
                  </div>
                </div>
                <div className="text-2xl font-extrabold text-slate-900 mt-3">{data.sickCount}</div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">Total Pengajuan Cuti</span>
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <FileCheck size={18} />
                  </div>
                </div>
                <div className="text-2xl font-extrabold text-slate-900 mt-3">{data.totalRequests}</div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">Divisi & Atasan</span>
                  <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                    <Building2 size={18} />
                  </div>
                </div>
                <div className="font-extrabold text-sm text-slate-900 mt-3 truncate">
                  {data.profile?.division_name || 'Belum ada divisi'}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                  Ketua: {data.profile?.leader_name || '-'}
                </div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="space-y-1">
                <div className="text-sm font-bold text-slate-900">Pantau Riwayat & Status Pengajuan Cuti Anda</div>
                <p className="text-xs text-slate-500">
                  Cek progres verifikasi Ketua Divisi maupun persetujuan final HRD secara realtime.
                </p>
              </div>
              <Link
                href="/leaves"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 text-xs font-bold text-slate-700 transition self-start sm:self-auto"
              >
                Lihat Riwayat Cuti <ArrowRight size={14} />
              </Link>
            </div>
          </>
        )}

        {/* 3. DASHBOARD KETUA DIVISI */}
        {user.role === 'leader' && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">Pengajuan Masuk Divisi</span>
                  <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                    <FileCheck size={18} />
                  </div>
                </div>
                <div className="text-2xl font-extrabold text-slate-900 mt-3">{data.totalIncoming}</div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">Pending Verifikasi Anda</span>
                  <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                    <Clock size={18} />
                  </div>
                </div>
                <div className="flex items-baseline justify-between mt-3">
                  <span className="text-2xl font-extrabold text-amber-600">{data.pendingCount}</span>
                  <Link
                    href="/approvals/leader"
                    className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-700"
                  >
                    Verifikasi <ArrowRight size={13} />
                  </Link>
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">Sisa Kuota Pribadi</span>
                  <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <Calendar size={18} />
                  </div>
                </div>
                <div className="text-2xl font-extrabold text-indigo-600 mt-3">
                  {Number(user.annual_quota)} <span className="text-xs font-medium text-slate-400">hari</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                  <div>
                    <h2 className="font-bold text-sm text-slate-900">Anggota Divisi</h2>
                    <p className="text-[11px] text-slate-500">{data.division?.name || 'Belum terhubung ke divisi'}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold">
                    {data.members?.length ?? 0} Anggota
                  </span>
                </div>

                {data.members?.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">Belum ada anggota divisi.</div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {data.members.map((m) => (
                      <div key={m.id} className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/80 transition">
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-slate-900 truncate">{m.full_name}</div>
                          <div className="text-xs text-slate-500 truncate">{m.email}</div>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold shrink-0">
                          {Number(m.annual_quota)} hari
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                  <div>
                    <h2 className="font-bold text-sm text-slate-900">Anggota Sedang Cuti Minggu Ini</h2>
                    <p className="text-[11px] text-slate-500">Pengajuan berstatus Approved dalam 7 hari ke depan</p>
                  </div>
                  <UserCheck size={16} className="text-slate-400" />
                </div>

                {data.onLeaveThisWeek?.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">
                    Tidak ada anggota yang sedang cuti minggu ini.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {data.onLeaveThisWeek.map((l) => (
                      <div key={l.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 hover:bg-slate-50/80 transition">
                        <div>
                          <div className="font-bold text-sm text-slate-900">{l.full_name}</div>
                          <div className="text-xs text-slate-500">{l.leave_type_name}</div>
                        </div>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 text-xs font-semibold self-start sm:self-auto">
                          {l.start_date?.slice(0, 10)} s.d. {l.end_date?.slice(0, 10)} ({Number(l.total_days)} hr)
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {/* 4. DASHBOARD HRD */}
        {user.role === 'hrd' && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">Total Pengajuan Bulan Ini</span>
                  <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                    <Calendar size={18} />
                  </div>
                </div>
                <div className="text-2xl font-extrabold text-slate-900 mt-3">{data.monthlyRequests}</div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">Pending Final Approval</span>
                  <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                    <CheckSquare size={18} />
                  </div>
                </div>
                <div className="flex items-baseline justify-between mt-3">
                  <span className="text-2xl font-extrabold text-amber-600">{data.pendingFinal}</span>
                  <Link
                    href="/approvals/hrd"
                    className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-700"
                  >
                    Proses Sekarang <ArrowRight size={13} />
                  </Link>
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">Divisi Terdaftar</span>
                  <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <Building2 size={18} />
                  </div>
                </div>
                <div className="text-2xl font-extrabold text-indigo-600 mt-3">{data.divisions?.length ?? 0}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                  <div>
                    <h2 className="font-bold text-sm text-slate-900">Karyawan Sedang Cuti Bulan Ini</h2>
                    <p className="text-[11px] text-slate-500">Daftar cuti yang telah disetujui final pada bulan berjalan</p>
                  </div>
                  <ShieldCheck size={16} className="text-emerald-600" />
                </div>

                {data.onLeaveThisMonth?.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">Belum ada karyawan cuti bulan ini.</div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {data.onLeaveThisMonth.map((c) => (
                      <div key={c.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 hover:bg-slate-50/80 transition">
                        <div>
                          <div className="font-bold text-sm text-slate-900">{c.full_name}</div>
                          <div className="text-xs text-slate-500">
                            {c.division_name || 'Tanpa Divisi'} • {c.leave_type_name}
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-semibold self-start sm:self-auto">
                          {c.start_date?.slice(0, 10)} s.d. {c.end_date?.slice(0, 10)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                  <div>
                    <h2 className="font-bold text-sm text-slate-900">Daftar Divisi Perusahaan</h2>
                    <p className="text-[11px] text-slate-500">Struktur divisi aktif beserta ketua penanggung jawab</p>
                  </div>
                  <Building2 size={16} className="text-slate-400" />
                </div>

                <div className="divide-y divide-slate-100">
                  {(data.divisions || []).map((d) => (
                    <div key={d.id} className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/80 transition">
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-slate-900 truncate">{d.name}</div>
                        <div className="text-xs text-slate-500 truncate">Ketua: {d.leader_name}</div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold shrink-0">
                        {d.member_count} Anggota
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}