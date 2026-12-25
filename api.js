import { APP_CONFIG, getApiUrl } from './config.js';

export function getSavedSession() {
  try {
    const raw = localStorage.getItem(APP_CONFIG.SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.expires_at && Date.now() > Number(parsed.expires_at)) {
      localStorage.removeItem(APP_CONFIG.SESSION_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch (_) {
    return null;
  }
}

export function saveSession(session) {
  try {
    localStorage.setItem(APP_CONFIG.SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch (_) {}
}

export function clearSession() {
  try {
    localStorage.removeItem(APP_CONFIG.SESSION_STORAGE_KEY);
  } catch (_) {}
}

export function isApiConfigured() {
  const url = getApiUrl();
  return Boolean(url) && !url.includes('GANTI_DENGAN_DEPLOYMENT_ID_KAMU');
}

export async function apiCall(apiUrl, action, payload = {}, token = '') {
  const cleanUrl = String(apiUrl || '').trim();
  if (!cleanUrl || cleanUrl.includes('GANTI_DENGAN_DEPLOYMENT_ID_KAMU')) {
    throw new Error('URL Web App GAS belum dikonfigurasi pada config.js.');
  }

  const body = { action, ...payload };
  if (token) body.token = token;

  const controller = new AbortController();
  const timeoutMs = Number(APP_CONFIG.REQUEST_TIMEOUT_MS) || 30000;
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  let res;
  try {
    res = await fetch(cleanUrl, {
      signal: controller.signal,
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body)
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('Permintaan ke server melewati batas waktu. Periksa koneksi dan deployment GAS.');
    }
    throw new Error('Tidak dapat menghubungi server GAS: ' + (err?.message || err));
  } finally {
    clearTimeout(timeout);
  }

  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch (_) {
    throw new Error('Respons server bukan JSON valid. Cek izin akses Web App (Anyone).');
  }

  if (!res.ok || !json?.ok) {
    if (json?.code === 'UNAUTHORIZED') clearSession();
    throw new Error(json?.error || `Permintaan API gagal (HTTP ${res.status}).`);
  }
  return json;
}

export async function apiRequest(action, payload = {}, includeToken = true) {
  const apiUrl = getApiUrl();
  const session = getSavedSession();
  const token = includeToken ? String(session?.token || '').trim() : '';
  if (includeToken && !token) {
    throw new Error('Sesi belum ada atau sudah berakhir. Silakan login kembali.');
  }
  return apiCall(apiUrl, action, payload, token);
}

export async function loginApi(username, password) {
  const cleanUser = String(username || '').trim();
  const res = await apiRequest('login', { username: cleanUser, password }, false);
  const ttlSec = Number(res.expires_in || 28800);
  const session = {
    token: res.token,
    user: res.user,
    license: res.license || null,
    expires_at: Date.now() + ttlSec * 1000
  };
  saveSession(session);
  return session;
}

export const getBootstrapData = (sekolahId = '') =>
  apiRequest('getBootstrapData', { sekolah_id: sekolahId });

export const saveSekolahApi = (sekolah) =>
  apiRequest('saveSekolah', { sekolah });

export const upsertSiswaApi = (siswa) =>
  apiRequest('upsertSiswa', { siswa });

export const deleteSiswaApi = (siswa_id) =>
  apiRequest('deleteSiswa', { siswa_id });

export const saveMapelAktifApi = (items, meta = {}) =>
  apiRequest('saveMapelAktif', { items, ...meta });

export const saveNilaiBatchApi = (items, opts = {}) =>
  apiRequest('saveNilaiBatch', { items, ...opts });

export const saveAsesmenAwalBatchApi = (items) =>
  apiRequest('saveAsesmenAwalBatch', { items });

export const listUsersApi = () => apiRequest('listUsers');
export const upsertUserApi = (user) => apiRequest('upsertUser', { user });
export const upsertBankMapelApi = (item) => apiRequest('upsertBankMapel', { item });
export const deleteBankMapelApi = (bank_id) => apiRequest('deleteBankMapel', { bank_id });

// Helper modul perencanaan (Ref_CP -> Kaldik -> Draft_TP_ATP -> Prota/Prosem)
export const upsertRefCpApi = (item) => apiRequest('upsertRefCp', { item });
export const syncRefCpFeedApi = async (feed_url = '') => {
  const res = await apiRequest('syncRefCpFeed', { feed_url });
  return { ...res, synced: Number(res.synced ?? res.synced_count ?? 0) };
};
export const saveKaldikApi = (items, sekolah_id = '', tahun_ajaran = '', semester = '') =>
  apiRequest('saveKaldik', { items, sekolah_id, tahun_ajaran, semester });
export const generateDraftAtpApi = (payload) => apiRequest('generateDraftAtp', payload);
export const updateDraftAtpStatusApi = (atp_id, status_review) =>
  apiRequest('updateDraftAtpStatus', { atp_id, status_review });
export const publishAtpToBankApi = (payload) => apiRequest('publishAtpToBank', payload);
export const generateProtaProsemApi = (payload) => apiRequest('generateProtaProsem', payload);

// Utilitas pemeriksaan koneksi API.
export async function pingApi() {
  const url = getApiUrl();
  if (!url || url.includes('GANTI_DENGAN_DEPLOYMENT_ID_KAMU')) {
    throw new Error('URL Web App GAS belum dikonfigurasi pada config.js.');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), Number(APP_CONFIG.REQUEST_TIMEOUT_MS) || 30000);
  try {
    const res = await fetch(url, { method: 'GET', signal: controller.signal });
    const text = await res.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch (_) {
      throw new Error('Respons ping bukan JSON valid.');
    }
    if (!res.ok || json?.ok === false) {
      throw new Error(json?.error || 'Web App GAS tidak merespons dengan baik.');
    }
    return json;
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('Ping ke Web App GAS melewati batas waktu.');
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}
