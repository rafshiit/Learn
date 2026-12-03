

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Environment variable ${name} belum diatur.`);
  return v;
}

export const env = {
  get googleClientId() { return required('GOOGLE_CLIENT_ID'); },
  get googleClientSecret() { return required('GOOGLE_CLIENT_SECRET'); },
  /** Rahasia untuk mengenkripsi cookie sesi (min. 32 karakter acak). */
  get sessionSecret() { return required('SESSION_SECRET'); },
  /** Kunci AES-256 (base64, 32 byte) untuk mengenkripsi token Gmail & API key di Sheet. */
  get encryptionKey() { return required('ENCRYPTION_KEY'); },
  /** Daftar email yang boleh login ke aplikasi, dipisah koma. */
  get allowedEmails(): string[] {
    return (process.env.ALLOWED_EMAILS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  },
  /** URL publik aplikasi, mis. https://keuanganku-flame.vercel.app (untuk redirect OAuth). */
  appUrl(fallbackOrigin: string): string {
    return (process.env.APP_URL || fallbackOrigin).replace(/\/$/, '');
  },
};
