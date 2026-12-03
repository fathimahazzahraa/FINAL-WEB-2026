'use client';

import { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import {
  UserCircle,
  Camera,
  CheckCircle2,
  Calendar,
  Clock,
  Sparkles,
  Save,
  Search,
  X,
} from 'lucide-react';
import { fetchSessionUser, parseSafeJson } from '@/lib/clientauth';

export default function ProfilePage() {
  const [user, setUser] = useState(null);
  const [allUsers, setAllUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [userSearch, setUserSearch] = useState('');
  const [pageError, setPageError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({
    full_name: '',
    username: '',
    email: '',
    phone: '',
    address: '',
    avatar_url: '',
    role: 'user',
    annual_quota: 12,
    is_active: true,
    new_password: '',
  });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const selectTarget = (u) => {
    setSelectedUser(u);
    setMsg('');
    setErr('');
    setForm({
      full_name: u.full_name || '',
      username: u.username || '',
      email: u.email || '',
      phone: u.phone || '',
      address: u.address || '',
      avatar_url: u.avatar_url || '',
      role: u.role || 'user',
      annual_quota: Number(u.annual_quota ?? 12),
      is_active: u.is_active ?? true,
      new_password: '',
    });
  };

  const loadProfile = async (keepTargetId = null) => {
    const { user: currentUser, error, redirecting } = await fetchSessionUser();
    if (redirecting) return;
    if (error || !currentUser) {
      setPageError(error || 'Gagal memuat profil.');
      return;
    }

    setUser(currentUser);

    if (currentUser.role === 'admin') {
      const uRes = await fetch('/api/users', { cache: 'no-store' });
      const uList = await parseSafeJson(uRes);
      const safeList = Array.isArray(uList) ? uList : [];
      setAllUsers(safeList);

      const targetFromList = keepTargetId
        ? safeList.find((x) => Number(x.id) === Number(keepTargetId))
        : null;
      selectTarget(targetFromList || currentUser);
    } else {
      selectTarget(currentUser);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return allUsers;
    return allUsers.filter(
      (u) =>
        (u.full_name || '').toLowerCase().includes(q) ||
        (u.username || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.role || '').toLowerCase().includes(q)
    );
  }, [allUsers, userSearch]);

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setErr('');
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch('/api/upload', { method: 'POST', body: fd });
    const d = await parseSafeJson(res);
    setUploading(false);
    if (res.ok && d.url) setForm((prev) => ({ ...prev, avatar_url: d.url }));
    else setErr(d.error || 'Gagal mengunggah foto.');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    const targetId = selectedUser?.id;
    const res = await fetch('/api/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, target_id: targetId }),
    });
    const d = await parseSafeJson(res);
    if (!res.ok) return setErr(d.error || 'Gagal menyimpan perubahan.');
    setMsg(d.message || 'Profil berhasil diperbarui.');
    loadProfile(targetId);
  };

  if (pageError) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white border border-rose-200 rounded-2xl p-6 max-w-md w-full space-y-4 text-center shadow-sm">
          <div className="text-rose-600 font-bold text-base">Gagal Memuat Profil</div>
          <p className="text-xs text-slate-600">{pageError}</p>
          <div className="flex justify-center gap-2">
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
            >
              Coba Lagi
            </button>
            <Link
              href="/login"
              className="px-4 py-2 rounded-xl border text-xs font-semibold text-slate-700"
            >
              Ke Halaman Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!user || !selectedUser) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Memuat profil...
      </div>
    );
  }

  const initialQ = Number(selectedUser.initial_quota ?? 12);
  const remainQ = Number(selectedUser.annual_quota ?? 0);
  const usedQ = Math.max(0, initialQ - remainQ);

  return (
    <div className="min-h-screen bg-slate-50 pb-12">
      <Navbar user={user} />

      <main className="max-w-4xl mx-auto p-4 sm:p-6 space-y-6 animate-fade-in">
        {/* Header Halaman */}
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Profil & Informasi Kuota Cuti</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Perbarui data pribadi, foto profil, kata sandi, serta pantau sisa kuota cuti tahunan.
          </p>
        </div>

        {/* Panel Pencarian & Pemilihan Karyawan Khusus Admin */}
        {user.role === 'admin' && (
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="text-xs font-bold text-slate-800">
                Cari & Pilih Akun Karyawan untuk Diedit
              </div>
              <div className="text-[11px] text-slate-500">
                Ditemukan <strong className="text-slate-800">{filteredUsers.length}</strong> dari{' '}
                {allUsers.length} akun
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="relative">
                <Search
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => {
                    const val = e.target.value;
                    setUserSearch(val);
                    const q = val.trim().toLowerCase();
                    if (q) {
                      const matched = allUsers.filter(
                        (u) =>
                          (u.full_name || '').toLowerCase().includes(q) ||
                          (u.username || '').toLowerCase().includes(q) ||
                          (u.email || '').toLowerCase().includes(q) ||
                          (u.role || '').toLowerCase().includes(q)
                      );
                      if (
                        matched.length > 0 &&
                        !matched.some((m) => Number(m.id) === Number(selectedUser.id))
                      ) {
                        selectTarget(matched[0]);
                      }
                    }
                  }}
                  placeholder="Ketik nama karyawan, username, atau email..."
                  className="w-full border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 outline-none rounded-xl pl-9 pr-8 py-2 text-xs font-medium text-slate-800 transition"
                />
                {userSearch && (
                  <button
                    type="button"
                    onClick={() => setUserSearch('')}
                    aria-label="Hapus pencarian"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded-md cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <select
                value={selectedUser.id}
                onChange={(e) => {
                  const found = allUsers.find((x) => Number(x.id) === Number(e.target.value));
                  if (found) selectTarget(found);
                }}
                className="w-full border border-slate-200 bg-white focus:border-indigo-500 outline-none rounded-xl px-3.5 py-2 text-xs font-bold text-slate-700 transition"
              >
                {filteredUsers.length === 0 ? (
                  <option value="">-- Karyawan tidak ditemukan --</option>
                ) : (
                  filteredUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.full_name} (@{u.username}) • {u.role.toUpperCase()}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>
        )}

        {/* Kartu Ringkasan Kuota */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Kuota Tahunan Awal</span>
              <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center">
                <Calendar size={18} />
              </div>
            </div>
            <div className="text-2xl font-extrabold text-slate-900 mt-3">{initialQ} Hari</div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Terpakai / Direservasi</span>
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <Clock size={18} />
              </div>
            </div>
            <div className="text-2xl font-extrabold text-amber-600 mt-3">{usedQ} Hari</div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Sisa Kuota Realtime</span>
              <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Sparkles size={18} />
              </div>
            </div>
            <div className="text-2xl font-extrabold text-indigo-600 mt-3">{remainQ} Hari</div>
          </div>
        </div>

        {/* Form Profil */}
        <form
          onSubmit={handleSave}
          className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-5"
        >
          {msg && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 size={16} /> {msg}
            </div>
          )}
          {err && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl text-xs font-semibold">
              {err}
            </div>
          )}

          {/* Avatar & Role */}
          <div className="flex items-center gap-4 pb-4 border-b border-slate-100">
            {form.avatar_url ? (
              <img
                src={form.avatar_url}
                alt="Avatar"
                className="w-20 h-20 rounded-2xl object-cover border border-slate-200"
              />
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center">
                <UserCircle size={40} />
              </div>
            )}
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-sm text-slate-900">{selectedUser.full_name}</span>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-indigo-50 text-indigo-700">
                  {selectedUser.role}
                </span>
              </div>
              <label className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition">
                <Camera size={14} /> {uploading ? 'Mengunggah...' : 'Ubah Foto Profil'}
                <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Nama Lengkap *</label>
              <input
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="w-full border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 outline-none rounded-xl p-2.5 text-sm transition"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Username *</label>
              <input
                required
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                className="w-full border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 outline-none rounded-xl p-2.5 text-sm transition"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Email *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 outline-none rounded-xl p-2.5 text-sm transition"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Nomor Telepon</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="08xx-xxxx-xxxx"
                className="w-full border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 outline-none rounded-xl p-2.5 text-sm transition"
              />
            </div>
          </div>

          <div className="text-xs">
            <label className="block font-bold text-slate-700 mb-1">Alamat Domisili</label>
            <textarea
              rows={2}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 outline-none rounded-xl p-2.5 text-sm transition"
            />
          </div>

          <div className="text-xs">
            <label className="block font-bold text-slate-700 mb-1">
              Ganti Password Baru (Opsional, minimal 6 karakter)
            </label>
            <input
              type="password"
              value={form.new_password}
              onChange={(e) => setForm({ ...form, new_password: e.target.value })}
              placeholder="Kosongkan jika tidak ingin mengganti password"
              className="w-full border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 outline-none rounded-xl p-2.5 text-sm transition"
            />
          </div>

          {user.role === 'admin' && (() => {
            const isSelfEdit = Number(selectedUser.id) === Number(user.id);
            return (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Role Pengguna</label>
                  <select
                    disabled={isSelfEdit}
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                    className="w-full border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 outline-none rounded-xl p-2.5 text-sm disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed transition"
                  >
                    <option value="user">Karyawan (User)</option>
                    <option value="leader">Ketua Divisi</option>
                    <option value="hrd">HRD</option>
                    <option value="admin">Admin</option>
                  </select>
                  {isSelfEdit && (
                    <p className="text-[11px] text-amber-700 mt-1">
                      Admin tidak dapat mengubah role akunnya sendiri.
                    </p>
                  )}
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Sisa Kuota Cuti</label>
                  <input
                    type="number"
                    step="0.5"
                    value={form.annual_quota}
                    onChange={(e) => setForm({ ...form, annual_quota: e.target.value })}
                    className="w-full border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 outline-none rounded-xl p-2.5 text-sm transition"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Status Akun</label>
                  <select
                    disabled={isSelfEdit}
                    value={String(form.is_active)}
                    onChange={(e) => setForm({ ...form, is_active: e.target.value === 'true' })}
                    className="w-full border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 outline-none rounded-xl p-2.5 text-sm disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed transition"
                  >
                    <option value="true">Aktif</option>
                    <option value="false">Nonaktif</option>
                  </select>
                  {isSelfEdit && (
                    <p className="text-[11px] text-slate-400 mt-1">
                      Akun sendiri tidak dapat dinonaktifkan.
                    </p>
                  )}
                </div>
              </div>
            );
          })()}

          <div className="pt-2 border-t border-slate-100 flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl text-xs font-bold shadow-sm transition cursor-pointer"
            >
              <Save size={15} /> Simpan Perubahan Profil
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}