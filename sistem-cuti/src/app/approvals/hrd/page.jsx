'use client';

import { useEffect, useState } from 'react';
import Navbar from '@/components/Navbar';
import {
  Check,
  X,
  CheckSquare,
  ExternalLink,
  Calendar,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import { fetchSessionUser, parseSafeJson } from '@/lib/clientauth';

export default function HrdApprovalsPage() {
  const [user, setUser] = useState(null);
  const [tab, setTab] = useState('pending');
  const [items, setItems] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [modal, setModal] = useState(null);
  const [notes, setNotes] = useState('');
  const [pageError, setPageError] = useState('');
  const [err, setErr] = useState('');

  const loadData = async (activeTab = tab) => {
    const scope = activeTab === 'pending' ? 'hrd_queue' : 'all';
    const res = await fetch(`/api/leaves?scope=${scope}`, { cache: 'no-store' });
    const d = await parseSafeJson(res);
    setItems(Array.isArray(d) ? d : []);
    setSelectedIds([]);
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

      if (currentUser.role !== 'hrd') {
        window.location.replace('/dashboard');
        return;
      }

      setUser(currentUser);
      loadData('pending');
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

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBulkApprove = async () => {
    if (selectedIds.length === 0) return;
    const res = await fetch('/api/leaves/bulk-approve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: selectedIds }),
    });
    if (res.ok) loadData('pending');
  };

  const handleSingleAction = async (e) => {
    e.preventDefault();
    setErr('');
    const res = await fetch(`/api/leaves/${modal.item.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: modal.mode, notes }),
    });
    const d = await parseSafeJson(res);
    if (!res.ok) return setErr(d.error || 'Gagal memproses pengajuan.');
    setModal(null);
    setNotes('');
    loadData();
  };

  const statusBadgeColors = {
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
          <div className="text-rose-600 font-bold text-base">Gagal Memuat Halaman HRD</div>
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
              Persetujuan Final Cuti (HRD)
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Verifikasi akhir pengajuan dari Karyawan (via Ketua Divisi) maupun langsung dari Ketua Divisi.
            </p>
          </div>

          <div className="inline-flex p-1 rounded-xl bg-white border border-slate-200/80 shadow-2xs self-start">
            <button
              onClick={() => {
                setTab('pending');
                loadData('pending');
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                tab === 'pending'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Menunggu Final Approval
            </button>
            <button
              onClick={() => {
                setTab('all');
                loadData('all');
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                tab === 'all'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semua Pengajuan
            </button>
          </div>
        </div>

        {/* Toolbar Multi-Approve */}
        {tab === 'pending' && selectedIds.length > 0 && (
          <div className="bg-indigo-50/90 border border-indigo-200 p-4 rounded-2xl flex items-center justify-between gap-3">
            <span className="text-xs font-bold text-indigo-900">
              {selectedIds.length} pengajuan dipilih untuk disetujui sekaligus
            </span>
            <button
              onClick={handleBulkApprove}
              className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-2xs transition"
            >
              <CheckSquare size={15} /> Multi-Approve Terpilih
            </button>
          </div>
        )}

        {/* Daftar Kartu Pengajuan */}
        {items.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-10 text-center space-y-2">
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 size={22} />
            </div>
            <div className="text-sm font-bold text-slate-800">Tidak Ada Antrean Persetujuan</div>
            <p className="text-xs text-slate-500">
              Tidak ada data pengajuan cuti yang perlu diproses pada tab ini.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {items.map((item) => {
              const isActionable =
                item.status === 'Approved by Leader' ||
                (item.status === 'Pending' && item.employee_role === 'leader');

              return (
                <div
                  key={item.id}
                  className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm hover:border-indigo-200 transition flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    {/* Baris Header Pemohon */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        {tab === 'pending' && isActionable && (
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(item.id)}
                            onChange={() => toggleSelect(item.id)}
                            className="w-4 h-4 rounded text-indigo-600 shrink-0 cursor-pointer"
                          />
                        )}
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
                          <div className="text-[11px] text-slate-500 truncate">
                            {item.division_name || 'Tanpa Divisi'} • Sisa Kuota:{' '}
                            <strong className="text-slate-700">
                              {Number(item.employee_quota)} hr
                            </strong>
                          </div>
                        </div>
                      </div>

                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                          statusBadgeColors[item.status] || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>

                    {/* Rincian Cuti */}
                    <div className="bg-slate-50/90 border border-slate-100 p-3.5 rounded-xl text-xs space-y-2">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="font-bold text-indigo-700">{item.leave_type_name}</span>
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                          <Calendar size={12} className="text-slate-400" />
                          {item.start_date?.slice(0, 10)} s.d. {item.end_date?.slice(0, 10)} (
                          {Number(item.total_days)} hr)
                        </span>
                      </div>
                      <div className="text-slate-600">
                        <span className="text-slate-400">Alasan:</span> {item.reason}
                      </div>
                      <div className="text-slate-600">
                        <span className="text-slate-400">Handover:</span>{' '}
                        {item.handover_name || '-'} ({item.handover_notes || '-'})
                      </div>
                    </div>

                    {/* Info Verifikasi Ketua Divisi */}
                    {item.leader_approver_name && (
                      <div className="bg-blue-50/80 border border-blue-100 p-3 rounded-xl text-xs flex items-start gap-2">
                        <ShieldCheck size={15} className="text-blue-600 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-bold text-blue-900">
                            Diverifikasi Ketua Divisi: {item.leader_approver_name}
                          </div>
                          <div className="text-blue-700 text-[11px] mt-0.5">
                            Tanggal: {item.leader_approved_at?.slice(0, 10)} • Catatan:{' '}
                            {item.leader_notes || '-'}
                          </div>
                        </div>
                      </div>
                    )}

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

                  {/* Tombol Final Approve / Reject */}
                  {isActionable && (
                    <div className="flex gap-2 pt-3 border-t border-slate-100">
                      <button
                        onClick={() => {
                          setModal({ item, mode: 'hrd_approve' });
                          setNotes('');
                          setErr('');
                        }}
                        className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-2xs transition"
                      >
                        <Check size={15} /> Final Approve
                      </button>
                      <button
                        onClick={() => {
                          setModal({ item, mode: 'hrd_reject' });
                          setNotes('');
                          setErr('');
                        }}
                        className="flex-1 bg-rose-600 hover:bg-rose-700 text-white py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-2xs transition"
                      >
                        <X size={15} /> Reject
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Modal Keputusan Final HRD */}
      {modal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSingleAction}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-base text-slate-900">
                {modal.mode === 'hrd_approve'
                  ? 'Persetujuan Final HRD'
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
                {modal.mode === 'hrd_approve'
                  ? 'Catatan HRD (Opsional)'
                  : 'Catatan Penolakan (Wajib) *'}
              </label>
              <textarea
                required={modal.mode === 'hrd_reject'}
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={
                  modal.mode === 'hrd_approve'
                    ? 'Tambahkan catatan final jika diperlukan...'
                    : 'Tuliskan alasan penolakan (kuota cuti akan dikembalikan otomatis)...'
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
                  modal.mode === 'hrd_approve'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                Simpan Keputusan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}