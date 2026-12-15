import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPortalLinks,
  formatFirebaseAuthError,
  splitManagerAccounts,
} from './adminPortal';

test('buildPortalLinks maps ais-dev preview to live public ais-pre storefront and admin URLs', () => {
  const devLinks = buildPortalLinks(
    'https://ais-dev-bihuhacdx3ntap52izfpvt-1029895825345.asia-southeast1.run.app',
  );
  assert.equal(devLinks.isDevPreview, true);
  assert.equal(
    devLinks.currentUrl,
    'https://ais-dev-bihuhacdx3ntap52izfpvt-1029895825345.asia-southeast1.run.app/?page=admin',
  );
  assert.equal(
    devLinks.publicStoreUrl,
    'https://ais-pre-bihuhacdx3ntap52izfpvt-1029895825345.asia-southeast1.run.app',
  );
  assert.equal(
    devLinks.publicUrl,
    'https://ais-pre-bihuhacdx3ntap52izfpvt-1029895825345.asia-southeast1.run.app/?page=admin',
  );
  assert.equal(devLinks.publishedUrl, devLinks.publicUrl);

  const prodLinks = buildPortalLinks('https://greennest.vn/');
  assert.equal(prodLinks.isDevPreview, false);
  assert.equal(prodLinks.publicStoreUrl, 'https://greennest.vn');
  assert.equal(prodLinks.currentUrl, 'https://greennest.vn/?page=admin');
  assert.equal(prodLinks.publicUrl, 'https://greennest.vn/?page=admin');
  assert.equal(prodLinks.publishedUrl, 'https://greennest.vn/?page=admin');
});

test('splitManagerAccounts separates protected owners and removable approved managers', () => {
  const result = splitManagerAccounts({
    ownerEmails: ['enche912@gmail.com', 'doanthuylinh16@gmail.com'],
    adminAccounts: [
      {
        uid: 'u-owner',
        email: 'DoanThuyLinh16@gmail.com',
        role: 'admin',
        createdAt: '2026-12-14 08:00',
      },
      {
        uid: 'u-staff-1',
        email: 'staff1@greennest.vn',
        role: 'admin',
        createdAt: '2026-12-14 09:00',
      },
    ],
  });

  assert.deepEqual(result.owners, ['enche912@gmail.com', 'doanthuylinh16@gmail.com']);
  assert.equal(result.managers.length, 1);
  assert.equal(result.managers[0].uid, 'u-staff-1');
});

test('formatFirebaseAuthError translates popup and domain errors cleanly', () => {
  assert.match(
    formatFirebaseAuthError({ code: 'auth/popup-blocked' }, 'vi'),
    /chặn cửa sổ đăng nhập/,
  );
  assert.match(
    formatFirebaseAuthError({ code: 'auth/unauthorized-domain' }, 'en'),
    /not yet authorized/,
  );
  assert.match(
    formatFirebaseAuthError(new Error('Network timeout'), 'vi'),
    /Network timeout/,
  );
});
