import { AdminAccountRecord, Language } from '../data/greennestData';

export interface PortalLinks {
  currentUrl: string;
  publicUrl: string;
  publicStoreUrl: string;
  publishedUrl: string;
  isDevPreview: boolean;
}

export function buildPortalLinks(origin: string): PortalLinks {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const currentUrl = cleanOrigin ? `${cleanOrigin}/?page=admin` : '/?page=admin';
  const isDevPreview = /^https:\/\/ais-dev-/.test(cleanOrigin);
  const publicStoreUrl = isDevPreview
    ? cleanOrigin.replace(/^https:\/\/ais-dev-/, 'https://ais-pre-')
    : cleanOrigin;
  const publishedUrl = publicStoreUrl ? `${publicStoreUrl}/?page=admin` : '/?page=admin';

  return {
    currentUrl,
    publicUrl: publishedUrl,
    publicStoreUrl: publicStoreUrl || '/',
    publishedUrl,
    isDevPreview,
  };
}

export function splitManagerAccounts(params: {
  ownerEmails: readonly string[];
  adminAccounts: AdminAccountRecord[];
}): {
  owners: string[];
  managers: AdminAccountRecord[];
} {
  const normalizedOwners = new Set(
    params.ownerEmails.map((email) => email.trim().toLowerCase()),
  );
  const managers = params.adminAccounts.filter(
    (acc) => !normalizedOwners.has(acc.email.trim().toLowerCase()),
  );
  return {
    owners: [...params.ownerEmails],
    managers,
  };
}

export function formatFirebaseAuthError(error: unknown, lang: Language): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';
  const rawMessage = error instanceof Error ? error.message : String(error ?? '');

  if (code === 'auth/popup-blocked' || rawMessage.includes('popup-blocked')) {
    return lang === 'en'
      ? 'Your browser blocked the Google sign-in popup. Please allow popups for this site and try again.'
      : 'Trình duyệt đang chặn cửa sổ đăng nhập Google. Vui lòng cho phép mở popup rồi thử lại.';
  }
  if (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request' ||
    rawMessage.includes('popup-closed-by-user')
  ) {
    return lang === 'en'
      ? 'Google sign-in was closed before finishing. Click the button again to choose your account.'
      : 'Bạn đã đóng cửa sổ đăng nhập trước khi hoàn tất. Hãy bấm lại để chọn tài khoản Google.';
  }
  if (
    code === 'auth/unauthorized-domain' ||
    rawMessage.includes('unauthorized-domain')
  ) {
    return lang === 'en'
      ? 'This domain is not yet authorized in Firebase Authentication settings.'
      : 'Tên miền hiện tại chưa được cấp phép trong Firebase Authentication (Authorized Domains).';
  }
  return (
    rawMessage ||
    (lang === 'en'
      ? 'Google sign-in failed. Please try again.'
      : 'Đăng nhập Google chưa thành công. Vui lòng thử lại.')
  );
}
