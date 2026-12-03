'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  CalendarPlus,
  FileText,
  CheckSquare,
  Users,
  Building2,
  Sliders,
  UserCircle,
  Bell,
  LogOut,
  Menu,
  X,
  CalendarCheck2,
  CheckCheck,
} from 'lucide-react';

export default function Navbar({ user }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifs, setNotifs] = useState([]);

  useEffect(() => {
    setMobileOpen(false);
    setNotifOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!user) return;
    fetch('/api/notifications', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setNotifs(Array.isArray(d) ? d : []))
      .catch(() => {});
  }, [user, pathname]);

  if (!user) return null;

  const unreadCount = notifs.filter((n) => !n.is_read).length;

  const handleMarkAllRead = async () => {
    if (unreadCount === 0) return;
    await fetch('/api/notifications', { method: 'PATCH' });
    setNotifs((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const toggleNotif = async () => {
    const nextOpen = !notifOpen;
    setNotifOpen(nextOpen);
    if (nextOpen && unreadCount > 0) {
      await handleMarkAllRead();
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.replace('/login');
  };

  const getInitials = (name = '') =>
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((n) => n[0]?.toUpperCase())
      .join('');

  const isMenuActive = (href) => {
    if (href === '/leaves') return pathname === '/leaves';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const menus = [
    { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'user', 'leader', 'hrd'] },
    { href: '/leaves/new', label: 'Ajukan Cuti', icon: CalendarPlus, roles: ['user', 'leader'] },
    { href: '/leaves', label: 'Riwayat Cuti', icon: FileText, roles: ['user', 'leader'] },
    { href: '/approvals/leader', label: 'Verifikasi Divisi', icon: CheckSquare, roles: ['leader'] },
    { href: '/approvals/hrd', label: 'Persetujuan HRD', icon: CheckSquare, roles: ['hrd'] },
    { href: '/admin/users', label: 'Pengguna', icon: Users, roles: ['admin'] },
    { href: '/admin/divisions', label: 'Divisi', icon: Building2, roles: ['admin'] },
    { href: '/admin/leave-types', label: 'Jenis Cuti', icon: Sliders, roles: ['admin'] },
    { href: '/profile', label: 'Profil', icon: UserCircle, roles: ['admin', 'user', 'leader', 'hrd'] },
  ];

  const allowed = menus.filter((m) => m.roles.includes(user.role));

  const roleLabels = {
    admin: 'Admin',
    user: 'Karyawan',
    leader: 'Ketua Divisi',
    hrd: 'HRD',
  };

  return (
    <nav className="bg-slate-900/95 backdrop-blur-md text-white sticky top-0 z-40 border-b border-slate-800/90 shadow-lg shadow-slate-900/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3">
        {/* Brand & Navigasi Desktop */}
        <div className="flex items-center gap-5 min-w-0">
          <Link href="/dashboard" className="flex items-center gap-2.5 shrink-0 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 flex items-center justify-center shadow-md shadow-indigo-600/30 group-hover:scale-[1.03] transition">
              <CalendarCheck2 size={20} className="text-white" />
            </div>
            <div>
              <div className="font-extrabold text-base leading-none tracking-tight">CutiFlow</div>
              <div className="text-[10px] text-indigo-300/90 font-medium mt-0.5">
                Leave Management
              </div>
            </div>
          </Link>

          <div className="hidden xl:flex items-center gap-1">
            {allowed.map((item) => {
              const Icon = item.icon;
              const active = isMenuActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition ${
                    active
                      ? 'bg-indigo-600 text-white font-semibold shadow-sm shadow-indigo-600/30'
                      : 'text-slate-300 hover:bg-slate-800/90 hover:text-white'
                  }`}
                >
                  <Icon size={15} className={active ? 'text-white' : 'text-slate-400'} />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </div>

        {/* Aksi Kanan: Notifikasi, Profil, Keluar, Mobile Toggle */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {/* Notifikasi */}
          <div className="relative">
            <button
              type="button"
              onClick={toggleNotif}
              className={`p-2 rounded-xl border transition relative cursor-pointer ${
                notifOpen
                  ? 'bg-indigo-600 border-indigo-500 text-white'
                  : 'bg-slate-800/90 border-slate-700/80 hover:bg-slate-700 text-slate-200'
              }`}
              title="Notifikasi"
              aria-label="Notifikasi"
            >
              <Bell size={17} />
              {unreadCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-4 h-4 px-1 rounded-full bg-rose-500 ring-2 ring-slate-900 text-[10px] font-extrabold text-white flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2.5 w-80 sm:w-96 bg-white text-slate-800 rounded-2xl shadow-2xl border border-slate-200/90 overflow-hidden z-50 animate-fade-in">
                <div className="px-4 py-3 bg-slate-50/90 border-b border-slate-100 flex items-center justify-between">
                  <div className="font-bold text-xs text-slate-800 flex items-center gap-1.5">
                    <Bell size={13} className="text-indigo-600" />
                    Notifikasi Terbaru
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                    {notifs.length} Item
                  </span>
                </div>

                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                  {notifs.length === 0 ? (
                    <div className="p-6 text-xs text-slate-400 text-center">
                      Belum ada notifikasi masuk.
                    </div>
                  ) : (
                    notifs.map((n) => (
                      <Link
                        key={n.id}
                        href={n.link || '/leaves'}
                        className={`block p-3.5 hover:bg-slate-50 transition ${
                          !n.is_read ? 'bg-indigo-50/35' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="font-bold text-xs text-slate-900">{n.title}</div>
                          {!n.is_read && (
                            <span className="w-2 h-2 rounded-full bg-indigo-600 shrink-0 mt-1" />
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                          {n.message}
                        </div>
                      </Link>
                    ))
                  )}
                </div>

                {notifs.length > 0 && (
                  <div className="px-4 py-2 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                      <CheckCheck size={13} /> Semua notifikasi telah ditandai dibaca
                    </span>
                    <Link
                      href="/leaves"
                      className="font-bold text-indigo-600 hover:text-indigo-700"
                    >
                      Lihat Riwayat →
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Info Pengguna */}
          <Link
            href="/profile"
            className="hidden sm:flex items-center gap-2.5 bg-slate-800/90 hover:bg-slate-800 pl-1.5 pr-3 py-1 rounded-xl border border-slate-700/80 transition"
          >
            {user.avatar_url ? (
              <img
                src={user.avatar_url}
                alt={user.full_name}
                className="w-7 h-7 rounded-lg object-cover border border-slate-600 shrink-0"
              />
            ) : (
              <div className="w-7 h-7 rounded-lg bg-indigo-500/20 border border-indigo-400/30 text-indigo-200 font-bold text-[11px] flex items-center justify-center shrink-0">
                {getInitials(user.full_name)}
              </div>
            )}
            <div className="text-left leading-tight">
              <div className="text-xs font-semibold text-white truncate max-w-32">
                {user.full_name}
              </div>
              <div className="text-[10px] text-indigo-300 font-bold uppercase tracking-wide">
                {roleLabels[user.role] || user.role}
              </div>
            </div>
          </Link>

          {/* Tombol Keluar */}
          <button
            type="button"
            onClick={handleLogout}
            className="hidden sm:inline-flex items-center gap-1.5 bg-rose-600/90 hover:bg-rose-600 text-white px-3 py-2 rounded-xl text-xs font-bold shadow-2xs transition cursor-pointer"
          >
            <LogOut size={14} /> Keluar
          </button>

          {/* Tombol Menu Mobile */}
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Buka menu navigasi"
            className="xl:hidden p-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-700/80 text-slate-200 transition cursor-pointer"
          >
            {mobileOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>
      </div>

      {/* Menu Dropdown Mobile & Tablet */}
      {mobileOpen && (
        <div className="xl:hidden border-t border-slate-800 px-4 py-3.5 space-y-3 bg-slate-900 animate-fade-in">
          <div className="flex items-center justify-between px-2 pb-2 border-b border-slate-800/80">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-indigo-500/20 border border-indigo-400/30 text-indigo-200 font-bold text-xs flex items-center justify-center shrink-0">
                {getInitials(user.full_name)}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">{user.full_name}</div>
                <div className="text-[10px] text-indigo-300 font-bold uppercase">
                  {roleLabels[user.role] || user.role}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {allowed.map((item) => {
              const Icon = item.icon;
              const active = isMenuActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium transition ${
                    active
                      ? 'bg-indigo-600 text-white font-semibold'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon size={15} />
                  {item.label}
                </Link>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white py-2.5 rounded-xl text-xs font-bold transition cursor-pointer"
          >
            <LogOut size={14} /> Keluar dari Akun
          </button>
        </div>
      )}
    </nav>
  );
}