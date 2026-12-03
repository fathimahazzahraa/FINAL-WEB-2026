'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import { calculateWorkingDays } from '@/lib/leaveUtils';
import {
  Upload,
  RotateCcw,
  Send,
  ArrowLeft,
  Calendar,
  Info,
  CheckCircle2,
  X,
} from 'lucide-react';
import { fetchSessionUser, parseSafeJson } from '@/lib/clientauth';

export default function NewLeavePage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [leaveTypes, setLeaveTypes] = useState([]);
  const [colleagues, setColleagues] = useState([]);
  const [todayStr, setTodayStr] = useState('');
  const [pageError, setPageError] = useState('');
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const initialForm = {
    leave_type_id: '',
    is_half_day: false,
    start_date: '',
    end_date: '',
    reason: '',
    handover_user_id: '',
    handover_notes: '',
    attachment_url: '',
    leave_address: '',
    emergency_phone: '',
  };

  const [form, setForm] = useState(initialForm);

  useEffect(() => {
    setTodayStr(new Date().toLocaleDateString('en-CA'));
    let active = true;

    (async () => {
      const { user: currentUser, error: authErr, redirecting } = await fetchSessionUser();
      if (!active || redirecting) return;

      if (authErr || !currentUser) {
        setPageError(authErr || 'Gagal memuat sesi.');
        return;
      }

      if (!['user', 'leader'].includes(currentUser.role)) {
        window.location.replace('/dashboard');
        return;
      }

      setUser(currentUser);

      const ltRes = await fetch('/api/leave-types', { cache: 'no-store' });
      const lts = await parseSafeJson(ltRes);
      const activeLts = Array.isArray(lts) ? lts.filter((x) => x.is_active) : [];
      if (active) {
        setLeaveTypes(activeLts);
        if (activeLts[0]) setForm((p) => ({ ...p, leave_type_id: String(activeLts[0].id) }));
      }

      const colRes = await fetch('/api/users?handover_only=true', { cache: 'no-store' });
      const cols = await parseSafeJson(colRes);
      if (active) setColleagues(Array.isArray(cols) ? cols : []);
    })();

    return () => {
      active = false;
    };
  }, []);

  const selectedType = leaveTypes.find((t) => String(t.id) === String(form.leave_type_id));
  const calculatedDays = calculateWorkingDays(form.start_date, form.end_date, form.is_half_day);

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch('/api/upload', { method: 'POST', body: fd });
    const data = await parseSafeJson(res);
    setUploading(false);
    if (res.ok && data.url) setForm((prev) => ({ ...prev, attachment_url: data.url }));
    else setError(data.error || 'Gagal mengunggah file.');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    const res = await fetch('/api/leaves', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const data = await parseSafeJson(res);
    setSubmitting(false);

    if (!res.ok) {
      setError(data.error || 'Gagal mengirim pengajuan cuti.');
      return;
    }
    router.push('/leaves');
  };

  if (pageError) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white border border-rose-200 rounded-2xl p-6 max-w-md w-full space-y-4 text-center shadow-sm">
          <div className="text-rose-600 font-bold text-base">Gagal Memuat Halaman</div>
          <p className="text-xs text-slate-600">{pageError}</p>
          <Link
            href="/dashboard"
            className="inline-block px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
          >
            Kembali ke Dashboard
          </Link>
        </div>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="min-h-screen bg-slate-50 pb-12">
      <Navbar user={user} />

      <main className="max-w-4xl mx-auto p-4 sm:p-6 space-y-6 animate-fade-in">
        {/* Header Halaman */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">Form Pengajuan Cuti</h1>
            <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500 mt-1">
              <span>
                Tanggal Pengajuan: <strong className="text-slate-700">{todayStr || '-'}</strong>
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-bold">
                <Calendar size={11} /> Sisa Kuota: {Number(user.annual_quota)} hari
              </span>
            </div>
          </div>

          <Link
            href="/leaves"
            className="inline-flex items-center gap-1.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 px-3.5 py-2 rounded-xl text-xs font-bold shadow-2xs self-start transition"
          >
            <ArrowLeft size={14} /> Kembali ke Riwayat
          </Link>
        </div>

        {/* Form Pengajuan */}
        <form
          onSubmit={handleSubmit}
          className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-5"
        >
          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl text-xs font-semibold">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Jenis Cuti *</label>
              <select
                required
                value={form.leave_type_id}
                onChange={(e) => setForm({ ...form, leave_type_id: e.target.value })}
                className="w-full border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 outline-none rounded-xl p-2.5 text-sm font-medium transition"
              >
                {leaveTypes.map((lt) => (
                  <option key={lt.id} value={lt.id}>
                    {lt.name} {lt.deducts_annual_quota ? '(Potong Kuota)' : ''}
                  </option>
                ))}
              </select>
              {selectedType && (
                <p className="text-[11px] text-slate-500 mt-1.5 flex items-start gap-1">
                  <Info size={12} className="text-indigo-500 shrink-0 mt-0.5" />
                  <span>{selectedType.description}</span>
                </p>
              )}
            </div>

            <div className="flex flex-col justify-center">
              <label className="flex items-center gap-2.5 text-xs font-bold text-slate-700 cursor-pointer bg-slate-50/90 hover:bg-slate-100/80 p-3.5 rounded-xl border border-slate-200/80 transition">
                <input
                  type="checkbox"
                  checked={form.is_half_day}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setForm((p) => ({
                      ...p,
                      is_half_day: checked,
                      end_date: checked && p.start_date ? p.start_date : p.end_date,
                    }));
                  }}
                  className="rounded text-indigo-600"
                />
                <div>
                  <div>Cuti Setengah Hari (0.5 Hari Kerja)</div>
                  <div className="text-[11px] font-normal text-slate-500">
                    Tanggal selesai otomatis disamakan dengan tanggal mulai
                  </div>
                </div>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Tanggal Mulai *</label>
              <input
                type="date"
                required
                value={form.start_date}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    start_date: e.target.value,
                    end_date: p.is_half_day ? e.target.value : p.end_date,
                  }))
                }
                className="w-full border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 outline-none rounded-xl p-2.5 text-sm transition"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Tanggal Selesai *</label>
              <input
                type="date"
                required
                disabled={form.is_half_day}
                min={form.start_date}
                value={form.end_date}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                className="w-full border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 outline-none rounded-xl p-2.5 text-sm disabled:bg-slate-100 disabled:text-slate-400 transition"
              />
            </div>

            <div className="bg-indigo-50/80 border border-indigo-100 rounded-xl p-3.5 flex flex-col justify-center">
              <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                Total Hari Kerja
              </span>
              <span className="text-xl font-extrabold text-indigo-900 mt-0.5">
                {calculatedDays > 0 ? `${calculatedDays} Hari` : '0 Hari'}
              </span>
              <span className="text-[10px] text-indigo-500">Sabtu & Minggu otomatis dilewati</span>
            </div>
          </div>

          <div className="text-xs">
            <label className="block font-bold text-slate-700 mb-1">Alasan Cuti *</label>
            <textarea
              required
              rows={2}
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="Jelaskan keperluan pengajuan cuti Anda secara ringkas..."
              className="w-full border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 outline-none rounded-xl p-2.5 text-sm transition"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Rekan Pengganti (Handover)
              </label>
              <select
                value={form.handover_user_id}
                onChange={(e) => setForm({ ...form, handover_user_id: e.target.value })}
                className="w-full border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 outline-none rounded-xl p-2.5 text-sm transition"
              >
                <option value="">-- Pilih Rekan Pengganti (Opsional) --</option>
                {colleagues.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name} ({c.role.toUpperCase()})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Upload Lampiran{' '}
                {selectedType?.requires_attachment ? (
                  <span className="text-amber-700">(Wajib Dokumen Pendukung) *</span>
                ) : (
                  '(Opsional)'
                )}
              </label>
              <label
                className={`flex items-center justify-center gap-2 border border-dashed rounded-xl p-2.5 text-xs font-semibold cursor-pointer transition ${
                  form.attachment_url
                    ? 'border-emerald-300 bg-emerald-50/70 text-emerald-700'
                    : 'border-slate-300 bg-slate-50/70 hover:border-indigo-500 hover:bg-indigo-50/40 text-slate-700'
                }`}
              >
                {form.attachment_url ? <CheckCircle2 size={15} /> : <Upload size={15} />}
                {uploading
                  ? 'Mengunggah file...'
                  : form.attachment_url
                  ? 'Lampiran Terunggah (Klik untuk Ganti)'
                  : 'Pilih File (PDF / JPG / PNG)'}
                <input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div className="text-xs">
            <label className="block font-bold text-slate-700 mb-1">
              Catatan Serah Terima Tugas (Handover)
            </label>
            <textarea
              rows={2}
              value={form.handover_notes}
              onChange={(e) => setForm({ ...form, handover_notes: e.target.value })}
              placeholder="Rincian pekerjaan yang didelegasikan kepada rekan pengganti selama cuti..."
              className="w-full border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 outline-none rounded-xl p-2.5 text-sm transition"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Alamat Selama Cuti *</label>
              <input
                required
                value={form.leave_address}
                onChange={(e) => setForm({ ...form, leave_address: e.target.value })}
                placeholder="Alamat domisili/tujuan selama cuti"
                className="w-full border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 outline-none rounded-xl p-2.5 text-sm transition"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Nomor Telepon Darurat *
              </label>
              <input
                required
                value={form.emergency_phone}
                onChange={(e) => setForm({ ...form, emergency_phone: e.target.value })}
                placeholder="08xx-xxxx-xxxx"
                className="w-full border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 outline-none rounded-xl p-2.5 text-sm transition"
              />
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-4 border-t border-slate-100">
            <Link
              href="/leaves"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition"
            >
              <X size={14} /> Cancel
            </Link>
            <button
              type="button"
              onClick={() => setForm({ ...initialForm, leave_type_id: form.leave_type_id })}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition cursor-pointer"
            >
              <RotateCcw size={14} /> Reset Form
            </button>
            <button
              type="submit"
              disabled={submitting || uploading}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm disabled:opacity-50 transition cursor-pointer"
            >
              <Send size={14} /> {submitting ? 'Mengirim...' : 'Submit Pengajuan'}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}