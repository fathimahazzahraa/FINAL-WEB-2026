import './globals.css';

export const metadata = {
  title: 'CutiFlow - Sistem Manajemen Cuti Karyawan',
  description: 'Sistem Pengajuan dan Persetujuan Cuti Karyawan Terintegrasi',
};

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body className="bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}