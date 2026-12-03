'use client';

import { useEffect, useState, useMemo } from 'react';
import Navbar from '@/components/Navbar';
import {
  Building2,
  Plus,
  Pencil,
  Trash2,
  Users,
  UserPlus,
  UserMinus,
  Search,
  RotateCcw,
} from 'lucide-react';
import { fetchSessionUser, parseSafeJson } from '@/lib/clientauth';

export default function AdminDivisionsPage() {
  const [user, setUser] = useState(null);
  const [divisions, setDivisions] = useState([]);
  const [availableLeaders, setAvailableLeaders] = useState([]);
  const [unassignedUsers, setUnassignedUsers] = useState([]);
  const [selectedDivisionId, setSelectedDivisionId] = useState(null);
  const [pageError, setPageError] = useState('');

  // Filter & Sortir Divisi
  const [searchQuery, setSearchQuery] = useState('');
  const [leaderFilter, setLeaderFilter] = useState('');
  const [minMembersFilter, setMinMembersFilter] = useState('');
  const [sortBy, setSortBy] = useState('name_asc');

  // Modal Create / Edit Divisi
  const [divModalOpen, setDivModalOpen] = useState(false);
  const [editingDiv, setEditingDiv] = useState(null);
  const [divForm, setDivForm] = useState({ name: '', description: '', leader_id: '' });
  const [err, setErr] = useState('');

  // Tambah Anggota
  const [memberToAdd, setMemberToAdd] = useState('');
  const [memberMsg, setMemberMsg] = useState('');
  const [memberErr, setMemberErr] = useState('');

  const loadDivisions = async (currentSort = sortBy) => {
    const res = await fetch(`/api/divisions?sort=${encodeURIComponent(currentSort)}`, {
      cache: 'no-store',
    });
    const data = await parseSafeJson(res);
    if (!res.ok) {
      setPageError(data.error || 'Gagal memuat data divisi.');
      return;
    }

    const list = Array.isArray(data.divisions) ? data.divisions : [];
    setDivisions(list);
    setAvailableLeaders(Array.isArray(data.availableLeaders) ? data.availableLeaders : []);
    setUnassignedUsers(Array.isArray(data.unassignedUsers) ? data.unassignedUsers : []);

    if (list.length > 0) {
      setSelectedDivisionId((prev) =>
        prev && list.some((d) => Number(d.id) === Number(prev)) ? prev : list[0].id
      );
    } else {
      setSelectedDivisionId(null);
    }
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

      if (currentUser.role !== 'admin') {
        window.location.replace('/dashboard');
        return;
      }

      setUser(currentUser);
      await loadDivisions('name_asc');
    })();

    return () => {
      active = false;
    };
  }, []);

  const leaderOptions = useMemo(() => {
    const map = new Map();
    for (const d of divisions) {
      if (d.leader_id && d.leader_name) {
        map.set(String(d.leader_id), d.leader_name);
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [divisions]);

  const filteredDivisions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const minCount = minMembersFilter !== '' ? Number(minMembersFilter) : null;

    return divisions.filter((d) => {
      if (q) {
        const matchName = (d.name || '').toLowerCase().includes(q);
        const matchLeader = (d.leader_name || '').toLowerCase().includes(q);
        const matchDesc = (d.description || '').toLowerCase().includes(q);
        if (!matchName && !matchLeader && !matchDesc) return false;
      }
      if (leaderFilter && String(d.leader_id) !== String(leaderFilter)) {
        return false;
      }
      if (minCount !== null && Number(d.member_count || 0) < minCount) {
        return false;
      }
      return true;
    });
  }, [divisions, searchQuery, leaderFilter, minMembersFilter]);

  const selectedDivision = useMemo(
    () => divisions.find((d) => Number(d.id) === Number(selectedDivisionId)) || null,
    [divisions, selectedDivisionId]
  );

  // Calon ketua divisi untuk dropdown:
  // Saat buat baru: semua karyawan aktif yang belum menjadi ketua divisi (termasuk yang sudah berdivisi)
  // Saat edit: ditambah ketua divisi yang sedang menjabat di divisi ini
  const candidateLeaderChoices = useMemo(() => {
    if (!editingDiv) {
      return availableLeaders;
    }
    const alreadyInList = availableLeaders.some(
      (u) => Number(u.id) === Number(editingDiv.leader_id)
    );
    if (alreadyInList) return availableLeaders;
    return [
      {
        id: editingDiv.leader_id,
        full_name: editingDiv.leader_name,
        current_division_name: editingDiv.name,
      },
      ...availableLeaders,
    ];
  }, [editingDiv, availableLeaders]);

  const openCreateDivision = () => {
    setEditingDiv(null);
    setErr('');
    setDivForm({
      name: '',
      description: '',
      leader_id: availableLeaders[0]?.id ? String(availableLeaders[0].id) : '',
    });
    setDivModalOpen(true);
  };

  const openEditDivision = (div) => {
    setEditingDiv(div);
    setErr('');
    setDivForm({
      name: div.name || '',
      description: div.description || '',
      leader_id: String(div.leader_id || ''),
    });
    setDivModalOpen(true);
  };

  const handleSaveDivision = async (e) => {
    e.preventDefault();
    setErr('');

    const url = editingDiv ? `/api/divisions/${editingDiv.id}` : '/api/divisions';
    const method = editingDiv ? 'PUT' : 'POST';

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(divForm),
    });
    const data = await parseSafeJson(res);
    if (!res.ok) {
      setErr(data.error || 'Gagal menyimpan data divisi.');
      return;
    }

    setDivModalOpen(false);
    await loadDivisions();
  };

  const handleDeleteDivision = async (div) => {
    const firstConfirm = confirm(
      `Konfirmasi (1/2): Hapus divisi "${div.name}" beserta seluruh relasi anggotanya?`
    );
    if (!firstConfirm) return;

    const secondConfirm = confirm(
      `Konfirmasi terakhir (2/2): Yakin menghapus divisi "${div.name}"? Anggota akan kehilangan atribut divisi.`
    );
    if (!secondConfirm) return;

    const res = await fetch(`/api/divisions/${div.id}`, { method: 'DELETE' });
    const data = await parseSafeJson(res);
    if (!res.ok) {
      alert(data.error || 'Gagal menghapus divisi.');
      return;
    }
    await loadDivisions();
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    setMemberMsg('');
    setMemberErr('');
    if (!selectedDivision || !memberToAdd) return;

    const res = await fetch(`/api/divisions/${selectedDivision.id}/members`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: Number(memberToAdd) }),
    });
    const data = await parseSafeJson(res);
    if (!res.ok) {
      setMemberErr(data.error || 'Gagal menambahkan anggota divisi.');
      return;
    }

    setMemberToAdd('');
    setMemberMsg('Anggota berhasil ditambahkan ke divisi.');
    await loadDivisions();
  };

  const handleRemoveMember = async (member) => {
    if (!selectedDivision) return;
    if (!confirm(`Keluarkan "${member.full_name}" dari divisi "${selectedDivision.name}"?`)) {
      return;
    }

    setMemberMsg('');
    setMemberErr('');

    const res = await fetch(
      `/api/divisions/${selectedDivision.id}/members?user_id=${member.user_id}`,
      { method: 'DELETE' }
    );
    const data = await parseSafeJson(res);
    if (!res.ok) {
      setMemberErr(data.error || 'Gagal mengeluarkan anggota.');
      return;
    }

    setMemberMsg('Anggota berhasil dikeluarkan dari divisi.');
    await loadDivisions();
  };

  const resetFilters = () => {
    setSearchQuery('');
    setLeaderFilter('');
    setMinMembersFilter('');
    setSortBy('name_asc');
    loadDivisions('name_asc');
  };

  if (pageError) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white border border-rose-200 rounded-2xl p-6 max-w-md w-full space-y-4 text-center shadow-sm">
          <div className="text-rose-600 font-bold text-base">Gagal Memuat Divisi</div>
          <p className="text-xs text-slate-600">{pageError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold cursor-pointer"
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
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">CMS Manajemen Divisi</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Kelola struktur divisi, penetapan ketua divisi, dan keanggotaan tim.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateDivision}
            className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-sm transition self-start cursor-pointer"
          >
            <Plus size={16} /> Buat Divisi Baru
          </button>
        </div>

        {/* Filter & Sortir */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="relative">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama divisi atau ketua..."
                className="w-full border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 outline-none rounded-xl pl-9 pr-3 py-2 text-xs font-medium transition"
              />
            </div>

            <select
              value={leaderFilter}
              onChange={(e) => setLeaderFilter(e.target.value)}
              className="w-full border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 outline-none rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 transition"
            >
              <option value="">Semua Ketua Divisi</option>
              {leaderOptions.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>

            <select
              value={minMembersFilter}
              onChange={(e) => setMinMembersFilter(e.target.value)}
              className="w-full border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 outline-none rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 transition"
            >
              <option value="">Semua Jumlah Anggota</option>
              <option value="1">Minimal 1 Anggota</option>
              <option value="5">Minimal 5 Anggota</option>
              <option value="8">Minimal 8 Anggota</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => {
                const nextSort = e.target.value;
                setSortBy(nextSort);
                loadDivisions(nextSort);
              }}
              className="w-full border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 outline-none rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 transition"
            >
              <option value="name_asc">Sortir: Nama Divisi (A–Z)</option>
              <option value="name_desc">Sortir: Nama Divisi (Z–A)</option>
              <option value="members_desc">Jumlah Anggota (Terbanyak)</option>
              <option value="members_asc">Jumlah Anggota (Tersedikit)</option>
              <option value="created_desc">Tanggal Dibuat (Terbaru)</option>
              <option value="created_asc">Tanggal Dibuat (Terlama)</option>
            </select>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>
              Menampilkan <strong className="text-slate-800">{filteredDivisions.length}</strong> dari{' '}
              {divisions.length} divisi
            </span>
            {(searchQuery || leaderFilter || minMembersFilter || sortBy !== 'name_asc') && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer"
              >
                <RotateCcw size={12} /> Reset Filter
              </button>
            )}
          </div>
        </div>

        {/* Konten Utama: Daftar Divisi & Detail Anggota */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Daftar Divisi */}
          <div className="lg:col-span-6 space-y-3">
            {filteredDivisions.length === 0 ? (
              <div className="bg-white p-8 rounded-2xl border border-slate-200/80 text-center text-xs text-slate-400">
                Tidak ada divisi yang sesuai dengan kriteria.
              </div>
            ) : (
              filteredDivisions.map((div) => {
                const isSelected = Number(div.id) === Number(selectedDivision?.id);
                return (
                  <div
                    key={div.id}
                    onClick={() => setSelectedDivisionId(div.id)}
                    className={`bg-white p-5 rounded-2xl border transition cursor-pointer shadow-2xs ${
                      isSelected
                        ? 'border-indigo-500 ring-2 ring-indigo-500/15'
                        : 'border-slate-200/80 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Building2 size={16} className="text-indigo-600 shrink-0" />
                          <h2 className="font-bold text-sm text-slate-900 truncate">{div.name}</h2>
                        </div>
                        <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                          {div.description || 'Tidak ada deskripsi divisi.'}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => openEditDivision(div)}
                          title="Edit Divisi"
                          className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-indigo-50 hover:text-indigo-600 text-slate-600 transition cursor-pointer"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDivision(div)}
                          title="Hapus Divisi"
                          className="p-2 rounded-xl border border-rose-200/80 bg-rose-50/70 hover:bg-rose-100 text-rose-600 transition cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3.5 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span className="text-slate-600">
                        Ketua: <strong className="text-slate-900">{div.leader_name}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-bold text-[11px]">
                        <Users size={12} /> {div.member_count} Anggota
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Detail Anggota Divisi */}
          <div className="lg:col-span-6">
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100">
                <h2 className="font-bold text-sm text-slate-900">
                  {selectedDivision
                    ? `Detail Anggota — ${selectedDivision.name}`
                    : 'Detail Anggota Divisi'}
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {selectedDivision
                    ? `Ketua Divisi: ${selectedDivision.leader_name} • Dibentuk ${
                        selectedDivision.created_at?.slice(0, 10) || '-'
                      }`
                    : 'Pilih salah satu divisi untuk melihat dan mengelola anggota.'}
                </p>
              </div>

              {selectedDivision ? (
                <div className="p-5 space-y-4">
                  {memberMsg && (
                    <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-3.5 py-2.5 rounded-xl text-xs font-semibold">
                      {memberMsg}
                    </div>
                  )}
                  {memberErr && (
                    <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3.5 py-2.5 rounded-xl text-xs font-semibold">
                      {memberErr}
                    </div>
                  )}

                  {/* Form Tambah Anggota */}
                  <form onSubmit={handleAddMember} className="flex gap-2">
                    <select
                      value={memberToAdd}
                      onChange={(e) => setMemberToAdd(e.target.value)}
                      className="flex-1 border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 outline-none rounded-xl px-3 py-2 text-xs font-medium transition"
                    >
                      <option value="">-- Pilih Karyawan untuk Ditambahkan --</option>
                      {unassignedUsers.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.full_name} (@{u.username})
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      disabled={!memberToAdd}
                      className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer shrink-0"
                    >
                      <UserPlus size={14} /> Tambah
                    </button>
                  </form>

                  {/* Daftar Anggota */}
                  {selectedDivision.members?.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                      Belum ada anggota pada divisi ini.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
                      {selectedDivision.members.map((m) => (
                        <div
                          key={m.user_id}
                          className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/80 transition"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-xs text-slate-900 truncate">
                              {m.full_name}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {m.email} •{' '}
                              <span
                                className={
                                  m.is_active
                                    ? 'text-emerald-700 font-semibold'
                                    : 'text-rose-700 font-semibold'
                                }
                              >
                                {m.is_active ? 'Aktif' : 'Nonaktif'}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveMember(m)}
                            title="Keluarkan dari Divisi"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold transition cursor-pointer shrink-0"
                          >
                            <UserMinus size={13} /> Keluarkan
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-8 text-center text-xs text-slate-400">
                  Belum ada divisi terdaftar.
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Modal Tambah / Edit Divisi */}
      {divModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveDivision}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <h3 className="font-bold text-base text-slate-900">
              {editingDiv ? 'Edit Divisi' : 'Buat Divisi Baru'}
            </h3>

            {err && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3.5 py-2.5 rounded-xl text-xs font-semibold">
                {err}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Nama Divisi *</label>
                <input
                  required
                  value={divForm.name}
                  onChange={(e) => setDivForm({ ...divForm, name: e.target.value })}
                  placeholder="Contoh: Teknologi Informasi"
                  className="w-full border border-slate-200 focus:border-indigo-500 outline-none rounded-xl p-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Ketua Divisi *</label>
                <select
                  required
                  value={divForm.leader_id}
                  onChange={(e) => setDivForm({ ...divForm, leader_id: e.target.value })}
                  className="w-full border border-slate-200 focus:border-indigo-500 outline-none rounded-xl p-2.5 text-sm bg-white"
                >
                  <option value="">-- Pilih Calon Ketua Divisi --</option>
                  {candidateLeaderChoices.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.full_name}
                      {u.current_division_name ? ` (Anggota ${u.current_division_name})` : ''}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500 mt-1">
                  Menampilkan karyawan yang belum menjadi Ketua Divisi (termasuk yang sudah
                  terdaftar sebagai anggota divisi).
                </p>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Deskripsi (Opsional)</label>
                <textarea
                  rows={2}
                  value={divForm.description}
                  onChange={(e) => setDivForm({ ...divForm, description: e.target.value })}
                  placeholder="Deskripsi tugas pokok divisi..."
                  className="w-full border border-slate-200 focus:border-indigo-500 outline-none rounded-xl p-2.5 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDivModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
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