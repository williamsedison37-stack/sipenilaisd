const STORAGE_KEY_API_URL = 'sipenilaian_api_url';
export const SESSION_STORAGE_KEY = 'sipenilaian_session';

// URL Web App Google Apps Script (/exec) terpasang otomatis untuk semua admin & guru
// Ganti dengan URL /exec hasil deployment GAS milik sekolah/pengelola.
const DEFAULT_API_URL =
  'https://script.google.com/macros/s/AKfycbzxo4xE7lXgVogpTmAutBSU0riuSeMySHu6WXcdnrLSyJ2EF84qEgzSy9fJCu1d4MLj/exec';

export const DEVELOPER_CONTACT = Object.freeze({
  brand: 'SiPenilai',
  author: 'Wilan1708',
  whatsapp: '082175496925',
  whatsappWaMe: '6282175496925',
  email: 'williamsedison37@gmail.com',
  tiktok: '@williamsedison1',
  instagram: 'williamsedison62',
  threads: 'williamsedison62',
  defaultSalesMessage:
    'Halo, saya ingin menanyakan akses dan lisensi aplikasi SIPENILAI Sekolah Dasar.'
});

export const LICENSE_CONFIG = Object.freeze({
  productCode: 'SIPENILAI-SD',
  productName: 'SIPENILAI Sekolah Dasar',
  plan: 'TRIAL',
  status: 'ACTIVE',
  licenseKey: '',
  maxSchools: 1,
  maxTeachers: 10,
  issuedAt: '2026-01-01',
  expiresAt: null,
  features: Object.freeze({
    autoSyncSheets: true,
    diagnosticExport: true,
    initialDiagnostic: true,
    raportPrint: true,
    multiRombel: true
  })
});

export const APP_CONFIG = Object.freeze({
  API_URL_STORAGE_KEY: STORAGE_KEY_API_URL,
  SESSION_STORAGE_KEY,
  DEFAULT_API_URL,
  REQUEST_TIMEOUT_MS: 30000,
  TIMEZONE: 'Asia/Jayapura',
  APP_VERSION: '2.0.1-planning'
});

export function getApiUrl() {
  try {
    const override = (localStorage.getItem(STORAGE_KEY_API_URL) || '').trim();
    return override || DEFAULT_API_URL.trim();
  } catch (_) {
    return DEFAULT_API_URL.trim();
  }
}

export function setApiUrl(url) {
  const clean = String(url || '').trim();
  try {
    if (clean) localStorage.setItem(STORAGE_KEY_API_URL, clean);
    else localStorage.removeItem(STORAGE_KEY_API_URL);
  } catch (_) {}
}

export function resetApiUrl() {
  setApiUrl('');
}

export function buildWhatsAppUrl(customText = '') {
  const msg = encodeURIComponent(customText || DEVELOPER_CONTACT.defaultSalesMessage);
  return `https://wa.me/${DEVELOPER_CONTACT.whatsappWaMe}?text=${msg}`;
}

export function evaluateLicense(override = {}) {
  const lic = {
    ...LICENSE_CONFIG,
    ...override,
    features: { ...LICENSE_CONFIG.features, ...(override.features || {}) }
  };

  const statusUpper = String(lic.status || '').toUpperCase();
  let expiredByDate = false;
  if (lic.expiresAt) {
    const rawExp = String(lic.expiresAt).trim();
    const normalized = /^\d{4}-\d{2}-\d{2}$/.test(rawExp) ? `${rawExp}T23:59:59+09:00` : rawExp;
    const expMs = Date.parse(normalized);
    if (!Number.isNaN(expMs) && Date.now() > expMs) {
      expiredByDate = true;
    }
  }

  const isValid = statusUpper === 'ACTIVE' && !expiredByDate;
  return {
    ...lic,
    expiredByDate,
    isValid,
    label: expiredByDate
      ? 'Kedaluwarsa'
      : statusUpper === 'ACTIVE'
        ? `Aktif (${lic.plan})`
        : statusUpper || 'Tidak Aktif'
  };
}
