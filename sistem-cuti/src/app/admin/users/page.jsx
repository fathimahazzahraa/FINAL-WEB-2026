'use client';

import { useEffect, useState } from 'react';
import Navbar from '@/components/Navbar';
import {
  UserPlus,
  Pencil,
  Trash2,
  Calendar,
  Building2,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { fetchSessionUser, parseSafeJson } from '@/lib/clientauth';

export default function AdminUsersPage() {
  const [user, setUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [divisions, setDivisions] = useState([]);
  const [filters, setFilters] = useState({
    role: '',
    division_id: '',
    active: '',
    tenure: '',
    sort: 'name_asc',
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [pageError, setPageError] = useState('');
  const [todayIso, setTodayIso] = useState('');
  const [form, setForm] = useState({
    username: '',
    email: '',
    password: '',
    full_name: '',
    role: 'user',
    annual_quota: 12,
    join_date: '',
    is_active: true,
  });
  const [err, setErr] = useState('');

  const loadData = async (f = filters) => {
    const q = new URLSearchParams(f).toString();
    const res = await fetch(`/api/users?${q}`, { cache: 'no-store' });
    const d = await parseSafeJson(res);
    setUsers(Array.isArray(d) ? d : []);
  };

  useEffect(() => {
    setTodayIso(new Date().toLocaleDateString('en-CA'));
    let active = true;

    (async () => {
      const { user: currentUser, error, redirecting } = await fetchSessionUser();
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

      const dRes = await fetch('/api/divisions', { cache: 'no-store' });
      const dList = await parseSafeJson(dRes);
      if (active) setDivisions(Array.isArray(dList) ? dList : []);

      const params = new URLSearchParams(window.location.search);
      const initialFilters = { ...filters, tenure: params.get('tenure') || '' };
      if (active) {
        setFilters(initialFilters);
        loadData(initialFilters);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const updateFilter = (patch) => {
    const nf = { ...filters, ...patch };
    setFilters(nf);
    loadData(nf);
  };

  const resetFilters = () => {
    const def = { role: '', division_id: '', active: '', tenure: '', sort: 'name_asc' };
    setFilters(def);
    loadData(def);
  };

  const hasActiveFilters =
    filters.role !== '' ||
    filters.division_id !== '' ||
    filters.active !== '' ||
    filters.tenure !== '' ||
    filters.sort !== 'name_asc';

  const openCreate = () => {
    setEditing(null);
    setErr('');
    setForm({
      username: '',
      email: '',
      password: '',
      full_name: '',
      role: 'user',
      annual_quota: 12,
      join_date: todayIso || new Date().toLocaleDateString('en-CA'),
      is_active: true,
    });
    setModalOpen(true);
  };

  const openEdit = (u) => {
    setEditing(u);
    setErr('');
    setForm({
      username: u.username,
      email: u.email,
      password: '',
      full_name: u.full_name,
      role: u.role,
      annual_quota: Number(u.annual_quota),
      join_date: u.join_date?.slice(0, 10) || '',
      is_active: u.is_active,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setErr('');
    const url = editing ? `/api/users/${editing.id}` : '/api/users';
    const method = editing ? 'PUT' : 'POST';

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const d = await parseSafeJson(res);
    if (!res.ok) return setErr(d.error || 'Gagal menyimpan data pengguna.');
    setModalOpen(false);
    loadData();
  };

  const handleDelete = async (u) => {
    if (!confirm(`Hapus pengguna "${u.full_name}"?`)) return;
    const res = await fetch(`/api/users/${u.id}`, { method: 'DELETE' });
    const d = await parseSafeJson(res);
    if (!res.ok) return alert(d.error || 'Gagal menghapus pengguna.');
    loadData();
  };

  const roleConfig = {
    admin: { label: 'Admin', badge: 'bg-slate-800 text-white' },
    hrd: { label: 'HRD', badge: 'bg-blue-100 text-blue-800' },
    leader: { label: 'Ketua Divisi', badge: 'bg-indigo-100 text-indigo-800' },
    user: { label: 'Karyawan', badge: 'bg-slate-100 text-slate-700' },
  };

  const isUnderOneYear = (joinDateStr) => {
    if (!joinDateStr || !todayIso) return false;
    const join = new Date(`${joinDateStr.slice(0, 10)}T00:00:00`);
    const now = new Date(`${todayIso}T00:00:00`);
    const months = (now.getFullYear() - join.getFullYear()) * 12 + (now.getMonth() - join.getMonth());
    const exactMonths = now.getDate() < join.getDate() ? months - 1 : months;
    return exactMonths < 12;
  };

  const getInitials = (name = '') =>
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((n) => n[0]?.toUpperCase())
      .join('');

  if (pageError) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white border border-rose-200 rounded-2xl p-6 max-w-md w-full space-y-4 text-center shadow-sm">
          <div className="text-rose-600 font-bold text-base">Gagal Memuat Halaman Pengguna</div>
          <p className="text-xs text-slate-600">{pageError}</p>
          <button onClick={() => window.location.reload()} className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold">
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
            <h1 className="text-2xl font-extrabold text-slate-900">CMS Manajemen Pengguna</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Kelola akun Admin, Karyawan, Ketua Divisi, HRD, dan kuota cuti awal.
            </p>
          </div>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-sm transition self-start"
          >
            <UserPlus size={16} /> Tambah Pengguna
          </button>
        </div>

        {/* Bar Filter & Urutkan */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <select
              value={filters.role}
              onChange={(e) => updateFilter({ role: e.target.value })}
              className="w-full border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 outline-none rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 transition"
            >
              <option value="">Semua Role</option>
              <option value="admin">Admin</option>
              <option value="user">Karyawan (User)</option>
              <option value="leader">Ketua Divisi</option>
              <option value="hrd">HRD</option>
            </select>

            <select
              value={filters.division_id}
              onChange={(e) => updateFilter({ division_id: e.target.value })}
              className="w-full border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 outline-none rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 transition"
            >
              <option value="">Semua Divisi</option>
              {divisions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>

            <select
              value={filters.active}
              onChange={(e) => updateFilter({ active: e.target.value })}
              className="w-full border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 outline-none rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 transition"
            >
              <option value="">Semua Status</option>
              <option value="true">Aktif</option>
              <option value="false">Nonaktif</option>
            </select>

            <select
              value={filters.tenure}
              onChange={(e) => updateFilter({ tenure: e.target.value })}
              className="w-full border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 outline-none rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 transition"
            >
              <option value="">Semua Masa Kerja</option>
              <option value="gte1">≥ 1 Tahun (Eligible)</option>
              <option value="lt1">&lt; 1 Tahun (Belum Eligible)</option>
            </select>

            <select
              value={filters.sort}
              onChange={(e) => updateFilter({ sort: e.target.value })}
              className="w-full border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 outline-none rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 transition"
            >
              <option value="name_asc">Sortir: Nama (A–Z)</option>
              <option value="name_desc">Sortir: Nama (Z–A)</option>
              <option value="join_desc">Bergabung (Terbaru)</option>
              <option value="join_asc">Bergabung (Terlama)</option>
              <option value="division_asc">Urutkan: Divisi</option>
            </select>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
            <span>
              Menampilkan <strong className="text-slate-800">{users.length}</strong> pengguna terdaftar
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 font-bold text-indigo-600 hover:text-indigo-700"
              >
                <RotateCcw size={12} /> Reset Filter
              </button>
            )}
          </div>
        </div>

        {/* TAMPILAN DESKTOP & TABLET */}
        <div className="hidden md:block bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <table className="w-full text-sm text-left table-fixed">
            <thead className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-3.5 px-5 w-[30%]">Pengguna</th>
                <th className="py-3.5 px-3 w-[24%]">Role & Divisi</th>
                <th className="py-3.5 px-3 w-[16%] text-center">Tgl Bergabung</th>
                <th className="py-3.5 px-3 w-[11%] text-center">Sisa Kuota</th>
                <th className="py-3.5 px-3 w-[9%] text-center">Status</th>
                <th className="py-3.5 px-4 w-[10%] text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-xs text-slate-400">
                    Tidak ada pengguna yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const rc = roleConfig[u.role] || roleConfig.user;
                  const underOneYear = ['user', 'leader'].includes(u.role) && isUnderOneYear(u.join_date);

                  return (
                    <tr key={u.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center shrink-0">
                            {getInitials(u.full_name)}
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 truncate">{u.full_name}</div>
                            <div className="text-[11px] text-slate-500 truncate">
                              <span className="font-mono font-semibold text-slate-600">@{u.username}</span> • {u.email}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3">
                        <div className="flex flex-col items-start gap-1 min-w-0">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${rc.badge}`}>
                            {rc.label}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs text-slate-500 truncate max-w-full">
                            <Building2 size={12} className="text-slate-400 shrink-0" />
                            <span className="truncate">{u.division_name || 'Tanpa Divisi'}</span>
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-center">
                        <div className="inline-flex flex-col items-center gap-1">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold">
                            <Calendar size={12} className="text-slate-500" />
                            {u.join_date?.slice(0, 10)}
                          </span>
                          {underOneYear && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-700">
                              <ShieldAlert size={10} /> &lt; 1 tahun
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-center">
                        <span className="inline-block px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-extrabold">
                          {Number(u.annual_quota)} hr
                        </span>
                      </td>

                      <td className="py-3.5 px-3 text-center">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            u.is_active ? 'bg-emerald-100/80 text-emerald-800' : 'bg-rose-100/80 text-rose-800'
                          }`}
                        >
                          {u.is_active ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => openEdit(u)}
                            title="Edit Pengguna"
                            className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-600 text-slate-600 transition shadow-2xs"
                          >
                            <Pencil size={14} />
                          </button>
                          {['user', 'leader'].includes(u.role) && (
                            <button
                              onClick={() => handleDelete(u)}
                              title="Hapus Pengguna"
                              className="p-2 rounded-xl border border-rose-200/80 bg-rose-50/70 hover:bg-rose-100 text-rose-600 transition shadow-2xs"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* TAMPILAN MOBILE */}
        <div className="md:hidden space-y-3">
          {users.map((u) => {
            const rc = roleConfig[u.role] || roleConfig.user;
            return (
              <div key={u.id} className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-700 font-bold text-xs flex items-center justify-center shrink-0">
                      {getInitials(u.full_name)}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-900 truncate">{u.full_name}</div>
                      <div className="text-xs text-slate-500 truncate">
                        @{u.username} • {u.email}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      onClick={() => openEdit(u)}
                      className="p-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-700"
                    >
                      <Pencil size={14} />
                    </button>
                    {['user', 'leader'].includes(u.role) && (
                      <button
                        onClick={() => handleDelete(u)}
                        className="p-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-600"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100 text-[11px]">
                  <span className={`px-2.5 py-0.5 rounded-full font-bold ${rc.badge}`}>{rc.label}</span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 font-semibold text-slate-700">
                    {u.division_name || 'Tanpa Divisi'}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-indigo-50 font-bold text-indigo-700">
                    Kuota: {Number(u.annual_quota)} hr
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-bold ${
                      u.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {u.is_active ? 'Aktif' : 'Nonaktif'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </main>

      {/* Modal Tambah / Edit Pengguna */}
      {modalOpen && (() => {
        const isEditingSelf = Boolean(editing && Number(editing.id) === Number(user.id));

        return (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <form onSubmit={handleSave} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
              <h3 className="font-bold text-base text-slate-900">
                {editing ? 'Edit Pengguna' : 'Tambah Pengguna Baru'}
              </h3>
              {err && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded-xl text-xs font-semibold">
                  {err}
                </div>
              )}
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nama Lengkap *</label>
                  <input
                    required
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    className="w-full border border-slate-200 focus:border-indigo-500 outline-none rounded-xl p-2.5 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Username *</label>
                    <input
                      required
                      value={form.username}
                      onChange={(e) => setForm({ ...form, username: e.target.value })}
                      className="w-full border border-slate-200 focus:border-indigo-500 outline-none rounded-xl p-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Role *</label>
                    <select
                      disabled={isEditingSelf}
                      value={form.role}
                      onChange={(e) => setForm({ ...form, role: e.target.value })}
                      className="w-full border border-slate-200 focus:border-indigo-500 outline-none rounded-xl p-2.5 text-sm bg-white disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                    >
                      <option value="user">Karyawan (User)</option>
                      <option value="leader">Ketua Divisi</option>
                      <option value="hrd">HRD</option>
                      <option value="admin">Admin</option>
                    </select>
                  </div>
                </div>
                {isEditingSelf && (
                  <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200/80 px-3 py-2 rounded-xl font-medium">
                    Anda sedang mengedit akun Anda sendiri. Role dan status aktif dikunci demi keamanan akses sistem.
                  </p>
                )}
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Email *</label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full border border-slate-200 focus:border-indigo-500 outline-none rounded-xl p-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {editing ? 'Reset Password Baru (Opsional)' : 'Password *'}
                  </label>
                  <input
                    type="password"
                    required={!editing}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder={editing ? 'Kosongkan jika tidak diubah' : 'Minimal 6 karakter'}
                    className="w-full border border-slate-200 focus:border-indigo-500 outline-none rounded-xl p-2.5 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Kuota Cuti (Default: 12)</label>
                    <input
                      type="number"
                      step="0.5"
                      required
                      value={form.annual_quota}
                      onChange={(e) => setForm({ ...form, annual_quota: e.target.value })}
                      className="w-full border border-slate-200 focus:border-indigo-500 outline-none rounded-xl p-2.5 text-sm"
                    />
                  </div>
                  {!editing ? (
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Tanggal Bergabung</label>
                      <input
                        type="date"
                        value={form.join_date}
                        onChange={(e) => setForm({ ...form, join_date: e.target.value })}
                        className="w-full border border-slate-200 focus:border-indigo-500 outline-none rounded-xl p-2.5 text-sm"
                      />
                    </div>
                  ) : (
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Status Aktif</label>
                      <select
                        disabled={isEditingSelf}
                        value={String(form.is_active)}
                        onChange={(e) => setForm({ ...form, is_active: e.target.value === 'true' })}
                        className="w-full border border-slate-200 focus:border-indigo-500 outline-none rounded-xl p-2.5 text-sm bg-white disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                      >
                        <option value="true">Aktif</option>
                        <option value="false">Nonaktif</option>
                      </select>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        );
      })()}
    </div>
  );
}