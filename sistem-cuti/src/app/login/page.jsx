'use client';

import { useState } from 'react';
import {
  CalendarCheck2,
  Lock,
  User,
  LogIn,
  Eye,
  EyeOff,
  CheckCircle2,
  ShieldCheck,
  Clock,
} from 'lucide-react';
import { parseSafeJson } from '@/lib/clientauth';

export default function LoginPage() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier,
          username: identifier,
          password,
          remember_me: rememberMe,
        }),
      });
      const data = await parseSafeJson(res);
      setLoading(false);

      if (!res.ok) {
        setErr(data.error || 'Username/email atau password salah.');
        return;
      }

      window.location.replace('/dashboard');
    } catch {
      setLoading(false);
      setErr('Tidak dapat terhubung ke server.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-5xl bg-white rounded-3xl border border-slate-200/80 shadow-xl shadow-slate-200/50 overflow-hidden grid grid-cols-1 lg:grid-cols-12 animate-fade-in">
        {/* Panel Visual & Informasi (Desktop) */}
        <div className="hidden lg:flex lg:col-span-6 flex-col justify-between p-10 bg-linear-to-br from-indigo-600 via-indigo-700 to-slate-900 text-white relative overflow-hidden">
          <div className="absolute -top-20 -right-20 w-64 h-64 rounded-full bg-white/10 blur-2xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-16 w-72 h-72 rounded-full bg-indigo-400/20 blur-2xl pointer-events-none" />

          <div className="relative space-y-6">
            <div className="inline-flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur-xs border border-white/20 flex items-center justify-center shadow-inner">
                <CalendarCheck2 size={22} className="text-white" />
              </div>
              <div>
                <span className="text-xl font-extrabold tracking-tight block leading-none">
                  CutiFlow
                </span>
                <span className="text-[11px] text-indigo-200 font-medium">
                  Enterprise Leave Management
                </span>
              </div>
            </div>

            <div className="space-y-3 pt-4">
              <h2 className="text-3xl font-extrabold leading-tight tracking-tight">
                Kelola Pengajuan & Persetujuan Cuti Lebih Tertata.
              </h2>
              <p className="text-sm text-indigo-100/90 leading-relaxed">
                Pantau sisa kuota cuti tahunan, alur verifikasi Ketua Divisi hingga persetujuan
                final HRD, serta notifikasi status secara real-time dalam satu portal.
              </p>
            </div>

            <div className="space-y-3 pt-2 text-xs text-indigo-50">
              <div className="flex items-center gap-3 bg-white/10 border border-white/10 rounded-2xl px-4 py-3">
                <ShieldCheck size={18} className="text-indigo-200 shrink-0" />
                <span>Verifikasi berjenjang transparan antara Ketua Divisi dan HRD</span>
              </div>
              <div className="flex items-center gap-3 bg-white/10 border border-white/10 rounded-2xl px-4 py-3">
                <Clock size={18} className="text-indigo-200 shrink-0" />
                <span>Perhitungan hari kerja otomatis & pembaruan kuota real-time</span>
              </div>
              <div className="flex items-center gap-3 bg-white/10 border border-white/10 rounded-2xl px-4 py-3">
                <CheckCircle2 size={18} className="text-indigo-200 shrink-0" />
                <span>Riwayat pengajuan lengkap dengan catatan & lampiran pendukung</span>
              </div>
            </div>
          </div>

          <div className="relative pt-8 border-t border-white/15 text-[11px] text-indigo-200/80 flex items-center justify-between">
            <span>Portal Internal Karyawan</span>
            <span>Aman & Terenkripsi</span>
          </div>
        </div>

        {/* Form Login */}
        <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col justify-center">
          <div className="w-full max-w-sm mx-auto space-y-6">
            {/* Brand Header Mobile */}
            <div className="lg:hidden text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center mx-auto shadow-md shadow-indigo-600/20">
                <CalendarCheck2 size={24} />
              </div>
              <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">CutiFlow</h1>
              <p className="text-xs text-slate-500">
                Sistem Manajemen Pengajuan & Persetujuan Cuti Karyawan
              </p>
            </div>

            <div className="space-y-1">
              <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-50 text-indigo-700">
                Selamat Datang Kembali
              </span>
              <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                Masuk ke Akun Anda
              </h2>
              <p className="text-xs text-slate-500">
                Masukkan username atau email perusahaan yang telah terdaftar.
              </p>
            </div>

            {err && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-2xl text-xs font-semibold">
                {err}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-3.5 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">
                    Username atau Email
                  </label>
                  <div className="relative">
                    <User
                      size={16}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                    />
                    <input
                      type="text"
                      required
                      autoComplete="username"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="Contoh: karyawan01 atau nama@perusahaan.co.id"
                      className="w-full border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 outline-none rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-slate-800 transition"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">Password</label>
                  <div className="relative">
                    <Lock
                      size={16}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                    />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan password Anda"
                      className="w-full border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 outline-none rounded-xl pl-10 pr-10 py-2.5 text-sm text-slate-800 transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 rounded-lg transition cursor-pointer"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none pt-0.5">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                  />
                  <span>Remember Me (Ingat sesi login)</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] disabled:opacity-50 text-white py-3 px-4 rounded-xl text-xs font-bold shadow-md shadow-indigo-600/20 transition cursor-pointer"
              >
                <LogIn size={15} /> {loading ? 'Memverifikasi Akun...' : 'Masuk ke Dashboard'}
              </button>
            </form>

            <p className="text-[11px] text-center text-slate-400">
              Mengalami kendala akses akun? Hubungi administrator atau tim HRD.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}