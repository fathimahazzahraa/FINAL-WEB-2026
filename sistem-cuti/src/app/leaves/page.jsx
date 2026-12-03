'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import {
  CalendarPlus,
  Eye,
  XCircle,
  ExternalLink,
  Calendar,
  RotateCcw,
  X,
  FileText,
} from 'lucide-react';
import { fetchSessionUser, parseSafeJson } from '@/lib/clientauth';

export default function LeaveHistoryPage() {
  const [user, setUser] = useState(null);
  const [leaves, setLeaves] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [sort, setSort] = useState('newest');
  const [detailModal, setDetailModal] = useState(null);
  const [cancelModal, setCancelModal] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [pageError, setPageError] = useState('');
  const [err, setErr] = useState('');

  const loadLeaves = async (st = statusFilter, so = sort) => {
    const res = await fetch(`/api/leaves?scope=mine&status=${st}&sort=${so}`, { cache: 'no-store' });
    const d = await parseSafeJson(res);
    setLeaves(Array.isArray(d) ? d : []);
  };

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
      loadLeaves();
    })();

    return () => {
      active = false;
    };
  }, []);

  const handleCancel = async (e) => {
    e.preventDefault();
    setErr('');
    const res = await fetch(`/api/leaves/${cancelModal.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'cancel', notes: cancelReason }),
    });
    const d = await parseSafeJson(res);
    if (!res.ok) return setErr(d.error || 'Gagal membatalkan pengajuan.');
    setCancelModal(null);
    setCancelReason('');
    loadLeaves();
  };

  const badgeColors = {
    Pending: 'bg-amber-100/80 text-amber-800',
    'Approved by Leader': 'bg-blue-100/80 text-blue-800',
    Approved: 'bg-emerald-100/80 text-emerald-800',
    Rejected: 'bg-rose-100/80 text-rose-800',
    Cancelled: 'bg-slate-200 text-slate-700',
  };

  if (pageError) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white border border-rose-200 rounded-2xl p-6 max-w-md w-full space-y-4 text-center shadow-sm">
          <div className="text-rose-600 font-bold text-base">Gagal Memuat Riwayat Cuti</div>
          <p className="text-xs text-slate-600">{pageError}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
          >
            Coba Lagi
          </button>
        </div>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="min-h-screen bg-slate-50 pb-12">
      <Navbar user={user} />

      <main className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6 animate-fade-in">
        {/* Header Halaman */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">Daftar Pengajuan Cuti Saya</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Pantau status persetujuan, timeline verifikasi, atau batalkan pengajuan yang masih Pending.
            </p>
          </div>
          {['user', 'leader'].includes(user.role) && (
            <Link
              href="/leaves/new"
              className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-sm self-start transition"
            >
              <CalendarPlus size={16} /> Ajukan Cuti Baru
            </Link>
          )}
        </div>

        {/* Bar Filter */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-3 items-center">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                loadLeaves(e.target.value, sort);
              }}
              className="border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 outline-none rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 transition"
            >
              <option value="">Semua Status</option>
              <option value="Pending">Pending</option>
              <option value="Approved by Leader">Approved by Leader</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
              <option value="Cancelled">Cancelled</option>
            </select>

            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                loadLeaves(statusFilter, e.target.value);
              }}
              className="border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 outline-none rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 transition"
            >
              <option value="newest">Urutkan: Terbaru</option>
              <option value="oldest">Urutkan: Terlama</option>
              <option value="start_asc">Tanggal Mulai Cuti</option>
            </select>

            {(statusFilter !== '' || sort !== 'newest') && (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('');
                  setSort('newest');
                  loadLeaves('', 'newest');
                }}
                className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-700"
              >
                <RotateCcw size={12} /> Reset
              </button>
            )}
          </div>

          <span className="text-[11px] text-slate-500">
            Total <strong className="text-slate-800">{leaves.length}</strong> pengajuan
          </span>
        </div>

        {/* TAMPILAN DESKTOP & TABLET (Tanpa Scroll Samping) */}
        <div className="hidden md:block bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <table className="w-full text-sm text-left table-fixed">
            <thead className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-3.5 px-5 w-[17%]">Kode</th>
                <th className="py-3.5 px-3 w-[21%]">Jenis Cuti</th>
                <th className="py-3.5 px-3 w-[23%]">Periode</th>
                <th className="py-3.5 px-3 w-[11%] text-center">Durasi</th>
                <th className="py-3.5 px-3 w-[16%] text-center">Status</th>
                <th className="py-3.5 px-4 w-[12%] text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {leaves.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-400 text-xs">
                    Belum ada data pengajuan cuti yang sesuai.
                  </td>
                </tr>
              ) : (
                leaves.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3.5 px-5 font-mono text-xs font-bold text-slate-700 truncate">
                      {l.request_code}
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="font-bold text-slate-900 truncate">{l.leave_type_name}</div>
                      <div className="text-[11px] text-slate-400">
                        Diajukan {l.request_date?.slice(0, 10)}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1 font-medium">
                        <Calendar size={12} className="text-slate-400 shrink-0" />
                        {l.start_date?.slice(0, 10)} s.d. {l.end_date?.slice(0, 10)}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-center">
                      <span className="inline-block px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-extrabold">
                        {Number(l.total_days)} hr
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-center">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-bold ${
                          badgeColors[l.status] || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {l.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setDetailModal(l)}
                          title="Lihat Detail"
                          className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-600 text-slate-600 transition shadow-2xs"
                        >
                          <Eye size={14} />
                        </button>
                        {l.status === 'Pending' && (
                          <button
                            onClick={() => {
                              setCancelModal(l);
                              setErr('');
                            }}
                            title="Batalkan Pengajuan"
                            className="p-2 rounded-xl border border-rose-200/80 bg-rose-50/70 hover:bg-rose-100 text-rose-600 transition shadow-2xs"
                          >
                            <XCircle size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* TAMPILAN MOBILE (Kartu Responsif Tanpa Scroll Samping) */}
        <div className="md:hidden space-y-3">
          {leaves.length === 0 ? (
            <div className="bg-white p-8 rounded-2xl border border-slate-200/80 text-center text-xs text-slate-400">
              Belum ada data pengajuan cuti.
            </div>
          ) : (
            leaves.map((l) => (
              <div
                key={l.id}
                className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-[11px] font-bold text-slate-400">
                      {l.request_code}
                    </div>
                    <div className="font-bold text-sm text-slate-900">{l.leave_type_name}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {l.start_date?.slice(0, 10)} s.d. {l.end_date?.slice(0, 10)}
                    </div>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      onClick={() => setDetailModal(l)}
                      className="p-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-700"
                    >
                      <Eye size={14} />
                    </button>
                    {l.status === 'Pending' && (
                      <button
                        onClick={() => {
                          setCancelModal(l);
                          setErr('');
                        }}
                        className="p-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-600"
                      >
                        <XCircle size={14} />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 text-[11px]">
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-bold ${
                      badgeColors[l.status] || 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {l.status}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-indigo-50 font-bold text-indigo-700">
                    {Number(l.total_days)} hari
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </main>

      {/* Modal Detail Pengajuan */}
      {detailModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <FileText size={16} />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900">Detail Pengajuan Cuti</h3>
                  <div className="text-[11px] font-mono text-slate-400">
                    {detailModal.request_code}
                  </div>
                </div>
              </div>
              <button
                onClick={() => setDetailModal(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50/90 p-3.5 rounded-xl border border-slate-100">
              <div>
                <span className="text-slate-400 block">Jenis Cuti</span>
                <strong className="text-slate-800">{detailModal.leave_type_name}</strong>
              </div>
              <div>
                <span className="text-slate-400 block">Durasi</span>
                <strong className="text-indigo-700">{Number(detailModal.total_days)} hari kerja</strong>
              </div>
              <div>
                <span className="text-slate-400 block">Periode</span>
                <strong className="text-slate-800">
                  {detailModal.start_date?.slice(0, 10)} s.d. {detailModal.end_date?.slice(0, 10)}
                </strong>
              </div>
              <div>
                <span className="text-slate-400 block">Kontak Darurat</span>
                <strong className="text-slate-800">{detailModal.emergency_phone}</strong>
              </div>
              <div className="col-span-2">
                <span className="text-slate-400 block">Alamat Selama Cuti</span>
                <strong className="text-slate-800">{detailModal.leave_address}</strong>
              </div>
              <div className="col-span-2">
                <span className="text-slate-400 block">Alasan Cuti</span>
                <span className="text-slate-700">{detailModal.reason}</span>
              </div>
              <div className="col-span-2">
                <span className="text-slate-400 block">Rekan Handover</span>
                <strong className="text-slate-800">{detailModal.handover_name || '-'}</strong>
                {detailModal.handover_notes && (
                  <p className="text-slate-600 mt-0.5">{detailModal.handover_notes}</p>
                )}
              </div>
            </div>

            {detailModal.attachment_url && (
              <a
                href={detailModal.attachment_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:underline"
              >
                <ExternalLink size={14} /> Lihat Dokumen / Surat Lampiran
              </a>
            )}

            <div className="border-t border-slate-100 pt-3 space-y-2 text-xs">
              <div className="font-bold text-slate-800">Timeline Persetujuan</div>
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                1. Diajukan pada <strong>{detailModal.request_date?.slice(0, 10)}</strong>
              </div>
              {detailModal.leader_approver_name && (
                <div className="p-2.5 rounded-xl bg-blue-50/80 border border-blue-100 text-blue-900">
                  2. Diverifikasi Ketua Divisi (<strong>{detailModal.leader_approver_name}</strong>):{' '}
                  {detailModal.leader_notes || 'Disetujui'}
                </div>
              )}
              {detailModal.hrd_approver_name && (
                <div className="p-2.5 rounded-xl bg-emerald-50/80 border border-emerald-100 text-emerald-900">
                  3. Keputusan Final HRD (<strong>{detailModal.hrd_approver_name}</strong>):{' '}
                  {detailModal.hrd_notes || detailModal.status}
                </div>
              )}
              {detailModal.rejection_reason && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-100 text-rose-700">
                  Alasan Penolakan: <strong>{detailModal.rejection_reason}</strong>
                </div>
              )}
              {detailModal.cancellation_reason && (
                <div className="p-2.5 rounded-xl bg-slate-100 text-slate-700">
                  Alasan Pembatalan: <strong>{detailModal.cancellation_reason}</strong>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Batalkan Pengajuan */}
      {cancelModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCancel}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-base text-slate-900">
                Batalkan Pengajuan ({cancelModal.request_code})
              </h3>
              <button
                type="button"
                onClick={() => setCancelModal(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Kuota cuti tahunan yang terpotong akan dikembalikan secara otomatis setelah pembatalan.
            </p>
            {err && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded-xl text-xs font-semibold">
                {err}
              </div>
            )}
            <div className="text-xs">
              <label className="block font-bold text-slate-700 mb-1">
                Alasan Pembatalan (Wajib) *
              </label>
              <textarea
                required
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Tuliskan alasan pembatalan pengajuan..."
                className="w-full border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 outline-none rounded-xl p-2.5 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setCancelModal(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Tutup
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
              >
                Konfirmasi Batalkan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}