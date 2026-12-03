
'use client';

import { useEffect, useState } from 'react';
import Navbar from '@/components/Navbar';
import { Plus, Pencil, Paperclip, Clock, Calendar, ShieldCheck } from 'lucide-react';
import { fetchSessionUser, parseSafeJson } from '@/lib/clientauth';

export default function AdminLeaveTypesPage() {
  const [user, setUser] = useState(null);
  const [types, setTypes] = useState([]);
  const [modal, setModal] = useState(null);
  const [pageError, setPageError] = useState('');
  const [err, setErr] = useState('');

  const [form, setForm] = useState({
    name: '',
    description: '',
    default_quota: 0,
    min_days_notice: '',
    max_days_after: '',
    requires_attachment: false,
    deducts_annual_quota: false,
    min_tenure_months: 0,
    is_active: true,
  });

  // Mengambil data jenis cuti
  const loadData = async () => {
    try {
      const res = await fetch('/api/leave-types', {
        cache: 'no-store',
      });

      const d = await parseSafeJson(res);
      setTypes(Array.isArray(d) ? d : []);
    } catch (error) {
      setPageError('Gagal mengambil data jenis cuti.');
    }
  };

  // Memeriksa sesi pengguna
  useEffect(() => {
    let active = true;

    (async () => {
      const {
        user: currentUser,
        error,
        redirecting,
      } = await fetchSessionUser();

      if (!active || redirecting) return;

      if (error || !currentUser) {
        setPageError(error || 'Gagal memuat sesi.');
        return;
      }

      if (currentUser.role !== 'admin') {
        window.location.replace('/dashboard');
        return;
      }

      setUser(currentUser);
      loadData();
    })();

    return () => {
      active = false;
    };
  }, []);

  // Membuka modal tambah
  const openCreateModal = () => {
    setErr('');

    setForm({
      name: '',
      description: '',
      default_quota: 0,
      min_days_notice: '',
      max_days_after: '',
      requires_attachment: false,
      deducts_annual_quota: false,
      min_tenure_months: 0,
      is_active: true,
    });

    setModal({ mode: 'create' });
  };

  // Membuka modal edit
  const openEditModal = (t) => {
    setErr('');

    setForm({
      name: t.name,
      description: t.description || '',
      default_quota: Number(t.default_quota),
      min_days_notice: t.min_days_notice ?? '',
      max_days_after: t.max_days_after ?? '',
      requires_attachment: t.requires_attachment,
      deducts_annual_quota: t.deducts_annual_quota,
      min_tenure_months: t.min_tenure_months ?? 0,
      is_active: t.is_active,
    });

    setModal({
      mode: 'edit',
      item: t,
    });
  };

  // Mencegah input angka negatif
  const handleNonNegativeChange = (field, value) => {
    // Izinkan input dikosongkan sementara
    if (value === '') {
      setForm((prev) => ({
        ...prev,
        [field]: '',
      }));
      return;
    }

    const number = Number(value);

    // Tolak angka negatif dan nilai tidak valid
    if (!Number.isFinite(number) || number < 0) {
      return;
    }

    // Pastikan masa kerja dan batas pengajuan bilangan bulat
    if (
      field !== 'default_quota' &&
      !Number.isInteger(number)
    ) {
      return;
    }

    // Kuota harus menggunakan kelipatan 0,5
    if (
      field === 'default_quota' &&
      !Number.isInteger(number * 2)
    ) {
      return;
    }

    setForm((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  // Validasi sebelum menyimpan
  const validateForm = () => {
    if (!form.name.trim()) {
      return 'Nama jenis cuti wajib diisi.';
    }

    const fields = [
      {
        name: 'Kuota Maksimal',
        value: form.default_quota,
        integer: false,
      },
      {
        name: 'Min. Masa Kerja',
        value: form.min_tenure_months,
        integer: true,
      },
      {
        name: 'Minimal Pengajuan',
        value: form.min_days_notice,
        integer: true,
      },
      {
        name: 'Maksimal Setelah',
        value: form.max_days_after,
        integer: true,
      },
    ];

    for (const field of fields) {
      if (
        field.value === '' ||
        field.value === null ||
        field.value === undefined
      ) {
        continue;
      }

      const number = Number(field.value);

      if (!Number.isFinite(number) || number < 0) {
        return `${field.name} tidak boleh bernilai negatif.`;
      }

      if (field.integer && !Number.isInteger(number)) {
        return `${field.name} harus berupa bilangan bulat.`;
      }

      if (
        !field.integer &&
        !Number.isInteger(number * 2)
      ) {
        return `${field.name} harus menggunakan kelipatan 0,5.`;
      }
    }

    return '';
  };

  // Mencegah tombol minus, plus, dan notasi eksponen
  const preventInvalidNumberKey = (e, allowDecimal = false) => {
    const blockedKeys = ['-', '+', 'e', 'E'];

    if (!allowDecimal) {
      blockedKeys.push('.', ',');
    }

    if (blockedKeys.includes(e.key)) {
      e.preventDefault();
    }
  };

  // Menyimpan data tambah atau edit
  const handleSave = async (e) => {
    e.preventDefault();
    setErr('');

    const validationError = validateForm();

    if (validationError) {
      setErr(validationError);
      return;
    }

    const url =
      modal.mode === 'edit'
        ? `/api/leave-types/${modal.item.id}`
        : '/api/leave-types';

    const method =
      modal.mode === 'edit' ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(form),
      });

      const data = await parseSafeJson(res);

      if (!res.ok) {
        setErr(data.error || 'Gagal menyimpan jenis cuti.');
        return;
      }

      setModal(null);
      await loadData();

    } catch (error) {
      setErr('Terjadi kesalahan saat menyimpan jenis cuti.');
    }
  };

  // Format aturan pengajuan cuti
  const formatNoticeRule = (t) => {
    const parts = [];

    if (t.min_days_notice !== null) {
      parts.push(`Min H-${t.min_days_notice}`);
    }

    if (t.max_days_after !== null) {
      parts.push(`Maks H+${t.max_days_after}`);
    }

    return parts.length > 0
      ? parts.join(' • ')
      : 'Fleksibel';
  };

  // Tampilan error halaman
  if (pageError) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white border border-rose-200 rounded-2xl p-6 max-w-md w-full space-y-4 text-center shadow-sm">
          <div className="text-rose-600 font-bold text-base">
            Gagal Memuat Konfigurasi Cuti
          </div>

          <p className="text-xs text-slate-600">
            {pageError}
          </p>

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

        {/* HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              CMS Konfigurasi Jenis Cuti
            </h1>

            <p className="text-xs text-slate-500 mt-0.5">
              Tambah atau ubah aturan cuti secara dinamis dari database tanpa hardcode.
            </p>
          </div>

          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-sm transition self-start"
          >
            <Plus size={16} />
            Tambah Jenis Cuti
          </button>
        </div>

        {/* TAMPILAN DESKTOP & TABLET */}
        <div className="hidden md:block bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <table className="w-full text-sm text-left table-fixed">
            <thead className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-3.5 px-5 w-[38%]">
                  Nama Jenis Cuti
                </th>

                <th className="py-3.5 px-3 w-[12%] text-center">
                  Kuota Default
                </th>

                <th className="py-3.5 px-3 w-[17%] text-center">
                  Batas Pengajuan
                </th>

                <th className="py-3.5 px-3 w-[12%] text-center">
                  Lampiran
                </th>

                <th className="py-3.5 px-3 w-[13%] text-center">
                  Potong Kuota
                </th>

                <th className="py-3.5 px-4 w-[8%] text-right">
                  Aksi
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {types.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="p-8 text-center text-xs text-slate-400"
                  >
                    Belum ada jenis cuti terdaftar.
                  </td>
                </tr>
              ) : (
                types.map((t) => (
                  <tr
                    key={t.id}
                    className="hover:bg-slate-50/80 transition align-top"
                  >
                    <td className="py-4 px-5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-slate-900">
                          {t.name}
                        </span>

                        {!t.is_active && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-600">
                            Nonaktif
                          </span>
                        )}

                        {Number(t.min_tenure_months) > 0 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700">
                            <ShieldCheck size={11} />
                            Min. {t.min_tenure_months} bln kerja
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                        {t.description || 'Tidak ada deskripsi tambahan.'}
                      </p>
                    </td>

                    <td className="py-4 px-3 text-center align-middle">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 text-xs font-bold">
                        <Calendar size={12} className="text-slate-500" />
                        {Number(t.default_quota)} hari
                      </span>
                    </td>

                    <td className="py-4 px-3 text-center align-middle">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50/80 text-blue-700 text-xs font-semibold">
                        <Clock size={12} />
                        {formatNoticeRule(t)}
                      </span>
                    </td>

                    <td className="py-4 px-3 text-center align-middle">
                      {t.requires_attachment ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100/80 text-amber-800 text-[11px] font-bold">
                          <Paperclip size={11} />
                          Wajib
                        </span>
                      ) : (
                        <span className="inline-block px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 text-[11px] font-semibold">
                          Tidak
                        </span>
                      )}
                    </td>

                    <td className="py-4 px-3 text-center align-middle">
                      {t.deducts_annual_quota ? (
                        <span className="inline-block px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-800 text-[11px] font-bold">
                          Ya
                        </span>
                      ) : (
                        <span className="inline-block px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 text-[11px] font-semibold">
                          Tidak
                        </span>
                      )}
                    </td>

                    <td className="py-4 px-4 text-right align-middle">
                      <button
                        onClick={() => openEditModal(t)}
                        title="Edit Jenis Cuti"
                        className="inline-flex items-center justify-center p-2 rounded-xl border border-slate-200 bg-white hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-600 text-slate-600 transition shadow-2xs"
                      >
                        <Pencil size={14} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* TAMPILAN MOBILE */}
        <div className="md:hidden space-y-3">
          {types.map((t) => (
            <div
              key={t.id}
              className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-bold text-sm text-slate-900">
                      {t.name}
                    </h3>

                    {!t.is_active && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-600">
                        Nonaktif
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    {t.description || '-'}
                  </p>
                </div>

                <button
                  onClick={() => openEditModal(t)}
                  className="p-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 shrink-0"
                >
                  <Pencil size={14} />
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100 text-[11px]">
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 font-bold text-slate-800">
                  Kuota: {Number(t.default_quota)} hari
                </span>

                <span className="px-2.5 py-1 rounded-lg bg-blue-50 font-semibold text-blue-700">
                  {formatNoticeRule(t)}
                </span>

                <span
                  className={`px-2.5 py-1 rounded-lg font-bold ${
                    t.requires_attachment
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  Lampiran: {t.requires_attachment ? 'Wajib' : 'Tidak'}
                </span>

                <span
                  className={`px-2.5 py-1 rounded-lg font-bold ${
                    t.deducts_annual_quota
                      ? 'bg-indigo-100 text-indigo-800'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  Potong Kuota: {t.deducts_annual_quota ? 'Ya' : 'Tidak'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </main>

      {/* MODAL TAMBAH DAN EDIT */}
      {modal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <h3 className="font-bold text-base">
              {modal.mode === 'create'
                ? 'Tambah Jenis Cuti'
                : 'Edit Jenis Cuti'}
            </h3>

            {err && (
              <div className="text-xs text-rose-600 font-semibold">
                {err}
              </div>
            )}

            <div className="space-y-3 text-xs">

              {/* NAMA JENIS CUTI */}
              <div>
                <label className="block font-bold mb-1">
                  Nama Jenis Cuti *
                </label>

                <input
                  required
                  value={form.name}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      name: e.target.value,
                    })
                  }
                  className="w-full border rounded-xl p-2 text-sm"
                />
              </div>

              {/* DESKRIPSI */}
              <div>
                <label className="block font-bold mb-1">
                  Deskripsi
                </label>

                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      description: e.target.value,
                    })
                  }
                  className="w-full border rounded-xl p-2 text-sm"
                />
              </div>

              {/* INPUT ANGKA */}
              <div className="grid grid-cols-2 gap-3">

                {/* KUOTA MAKSIMAL */}
                <div>
                  <label className="block font-bold mb-1">
                    Kuota Maksimal (Hari)
                  </label>

                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={form.default_quota}
                    onChange={(e) =>
                      handleNonNegativeChange(
                        'default_quota',
                        e.target.value
                      )
                    }
                    onKeyDown={(e) =>
                      preventInvalidNumberKey(e, true)
                    }
                    className="w-full border rounded-xl p-2 text-sm"
                  />
                </div>

                {/* MIN MASA KERJA */}
                <div>
                  <label className="block font-bold mb-1">
                    Min. Masa Kerja (Bulan)
                  </label>

                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={form.min_tenure_months}
                    onChange={(e) =>
                      handleNonNegativeChange(
                        'min_tenure_months',
                        e.target.value
                      )
                    }
                    onKeyDown={(e) =>
                      preventInvalidNumberKey(e)
                    }
                    className="w-full border rounded-xl p-2 text-sm"
                  />
                </div>

                {/* MINIMAL PENGAJUAN */}
                <div>
                  <label className="block font-bold mb-1">
                    Minimal Pengajuan (H-)
                  </label>

                  <input
                    type="number"
                    min="0"
                    step="1"
                    placeholder="Contoh: 3"
                    value={form.min_days_notice}
                    onChange={(e) =>
                      handleNonNegativeChange(
                        'min_days_notice',
                        e.target.value
                      )
                    }
                    onKeyDown={(e) =>
                      preventInvalidNumberKey(e)
                    }
                    className="w-full border rounded-xl p-2 text-sm"
                  />
                </div>

                {/* MAKSIMAL SETELAH */}
                <div>
                  <label className="block font-bold mb-1">
                    Maksimal Setelah (H+)
                  </label>

                  <input
                    type="number"
                    min="0"
                    step="1"
                    placeholder="Contoh: 3"
                    value={form.max_days_after}
                    onChange={(e) =>
                      handleNonNegativeChange(
                        'max_days_after',
                        e.target.value
                      )
                    }
                    onKeyDown={(e) =>
                      preventInvalidNumberKey(e)
                    }
                    className="w-full border rounded-xl p-2 text-sm"
                  />
                </div>
              </div>

              {/* LAMPIRAN */}
              <label className="flex items-center gap-2 font-bold pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.requires_attachment}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      requires_attachment: e.target.checked,
                    })
                  }
                />

                Wajib Melampirkan Dokumen / Surat Keterangan
              </label>

              {/* POTONG KUOTA */}
              <label className="flex items-center gap-2 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.deducts_annual_quota}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      deducts_annual_quota: e.target.checked,
                    })
                  }
                />

                Memotong Kuota Cuti Tahunan Utama
              </label>

              {/* STATUS AKTIF */}
              {modal.mode === 'edit' && (
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        is_active: e.target.checked,
                      })
                    }
                  />

                  Status Jenis Cuti Aktif
                </label>
              )}
            </div>

            {/* TOMBOL */}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="px-4 py-2 rounded-xl border text-xs font-semibold"
              >
                Batal
              </button>

              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
              >
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
