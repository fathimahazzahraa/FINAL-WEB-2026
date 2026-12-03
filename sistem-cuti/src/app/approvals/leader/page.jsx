'use client';

import { useEffect, useState } from 'react';
import Navbar from '@/components/Navbar';
import {
  Check,
  X,
  ExternalLink,
  Calendar,
  CheckCircle2,
  UserCheck,
} from 'lucide-react';
import { fetchSessionUser, parseSafeJson } from '@/lib/clientauth';

export default function LeaderApprovalsPage() {
  const [user, setUser] = useState(null);
  const [items, setItems] = useState([]);
  const [modal, setModal] = useState(null);
  const [notes, setNotes] = useState('');
  const [pageError, setPageError] = useState('');
  const [err, setErr] = useState('');

  const loadQueue = async () => {
    const res = await fetch('/api/leaves?scope=leader_queue', { cache: 'no-store' });
    const d = await parseSafeJson(res);
    setItems(Array.isArray(d) ? d : []);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      const { user: currentUser, error, redirecting } = await fetchSessionUser();
      if (!active || redirecting) return;

      if (error || !currentUser) {
        setPageError(error || 'Gagal memuat sesi.');
        return;
      }

      if (currentUser.role !== 'leader') {
        window.location.replace('/dashboard');
        return;
      }

      setUser(currentUser);
      loadQueue();
    })();

    return () => {
      active = false;
    };
  }, []);

  const getInitials = (name = '') =>
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((n) => n[0]?.toUpperCase())
      .join('');

  const handleAction = async (e) => {
    e.preventDefault();
    setErr('');
    const res = await fetch(`/api/leaves/${modal.item.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: modal.mode, notes }),
    });
    const d = await parseSafeJson(res);
    if (!res.ok) return setErr(d.error || 'Gagal menyimpan keputusan.');
    setModal(null);
    setNotes('');
    loadQueue();
  };

  if (pageError) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white border border-rose-200 rounded-2xl p-6 max-w-md w-full space-y-4 text-center shadow-sm">
          <div className="text-rose-600 font-bold text-base">Gagal Memuat Verifikasi</div>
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
            <h1 className="text-2xl font-extrabold text-slate-900">
              Verifikasi Pengajuan Cuti Anggota
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Tahap persetujuan pertama oleh Ketua Divisi sebelum diteruskan ke HRD.
            </p>
          </div>
          <span className="px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200/80 text-amber-800 text-xs font-bold self-start">
            {items.length} Menunggu Verifikasi
          </span>
        </div>

        {/* Konten Antrean */}
        {items.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-10 text-center space-y-2">
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 size={22} />
            </div>
            <div className="text-sm font-bold text-slate-800">Semua Pengajuan Sudah Diverifikasi</div>
            <p className="text-xs text-slate-500">
              Tidak ada pengajuan cuti anggota divisi yang menunggu persetujuan Anda saat ini.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {items.map((item) => (
              <div
                key={item.id}
                className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm hover:border-indigo-200 transition flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  {/* Info Pemohon */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {item.employee_avatar ? (
                        <img
                          src={item.employee_avatar}
                          alt=""
                          className="w-10 h-10 rounded-xl object-cover border border-slate-200 shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center shrink-0">
                          {getInitials(item.employee_name)}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-slate-900 truncate">
                          {item.employee_name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Diajukan {item.request_date?.slice(0, 10)}
                        </div>
                      </div>
                    </div>

                    <span className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-bold shrink-0">
                      {item.leave_type_name}
                    </span>
                  </div>

                  {/* Detail Pengajuan */}
                  <div className="bg-slate-50/90 border border-slate-100 p-3.5 rounded-xl text-xs space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1 font-bold text-slate-800">
                        <Calendar size={13} className="text-indigo-600" />
                        {item.start_date?.slice(0, 10)} s.d. {item.end_date?.slice(0, 10)}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 font-bold text-indigo-700">
                        {Number(item.total_days)} hari kerja
                      </span>
                    </div>

                    <div className="text-slate-600">
                      <span className="text-slate-400">Alasan:</span> {item.reason}
                    </div>

                    <div className="pt-1.5 border-t border-slate-200/70 flex items-start gap-1.5 text-slate-600">
                      <UserCheck size={13} className="text-slate-400 shrink-0 mt-0.5" />
                      <div>
                        <strong>Handover:</strong> {item.handover_name || 'Tidak ada'}
                        {item.handover_notes ? ` — ${item.handover_notes}` : ''}
                      </div>
                    </div>
                  </div>

                  {item.attachment_url && (
                    <a
                      href={item.attachment_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:underline"
                    >
                      <ExternalLink size={13} /> Lihat Lampiran Pendukung
                    </a>
                  )}
                </div>

                {/* Tombol Approve / Reject */}
                <div className="flex gap-2 pt-3 border-t border-slate-100">
                  <button
                    onClick={() => {
                      setModal({ item, mode: 'leader_approve' });
                      setNotes('');
                      setErr('');
                    }}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-2xs transition"
                  >
                    <Check size={15} /> Approve
                  </button>
                  <button
                    onClick={() => {
                      setModal({ item, mode: 'leader_reject' });
                      setNotes('');
                      setErr('');
                    }}
                    className="flex-1 bg-rose-600 hover:bg-rose-700 text-white py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-2xs transition"
                  >
                    <X size={15} /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Modal Keputusan Ketua Divisi */}
      {modal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleAction}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-base text-slate-900">
                {modal.mode === 'leader_approve'
                  ? 'Setujui Pengajuan Cuti'
                  : 'Tolak Pengajuan Cuti'}
              </h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>

            {err && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded-xl text-xs font-semibold">
                {err}
              </div>
            )}

            <div className="text-xs">
              <label className="block font-bold text-slate-700 mb-1">
                {modal.mode === 'leader_approve'
                  ? 'Catatan Persetujuan (Opsional)'
                  : 'Catatan Penolakan (Wajib) *'}
              </label>
              <textarea
                required={modal.mode === 'leader_reject'}
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={
                  modal.mode === 'leader_approve'
                    ? 'Tambahkan catatan untuk HRD jika diperlukan...'
                    : 'Jelaskan alasan penolakan pengajuan cuti...'
                }
                className="w-full border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 outline-none rounded-xl p-2.5 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                className={`px-4 py-2 rounded-xl text-white text-xs font-semibold ${
                  modal.mode === 'leader_approve'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                Konfirmasi Keputusan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}