export async function parseSafeJson(res) {
  try {
    const text = await res.text();
    if (!text) return {};
    return JSON.parse(text);
  } catch {
    return {};
  }
}

export async function fetchSessionUser() {
  try {
    const res = await fetch('/api/auth/me', { cache: 'no-store' });
    const data = await parseSafeJson(res);

    if (res.status === 401) {
      await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
      window.location.replace('/login');
      return { user: null, redirecting: true };
    }

    if (!res.ok) {
      return { user: null, error: data.error || `Terjadi kesalahan server (${res.status}).` };
    }

    if (!data.user) {
      return { user: null, error: 'Data sesi pengguna tidak ditemukan.' };
    }

    return { user: data.user, redirecting: false };
  } catch {
    return { user: null, error: 'Tidak dapat terhubung ke server. Periksa koneksi atau database Anda.' };
  }
}