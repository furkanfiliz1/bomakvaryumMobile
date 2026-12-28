const fs = require('node:fs');
const path = require('node:path');

const blocked = new Set(['bomakvaryum-d98d2', 'bomakvaryum-test']);
const required = ['apiKey', 'authDomain', 'projectId', 'appId', 'messagingSenderId', 'storageBucket'];
const optional = ['measurementId', 'databaseURL'];

// This is a configuration validator, not a deploy or Firebase connection.
function validateProfile(profile) {
  if (!profile || typeof profile !== 'object' || Array.isArray(profile)) throw Error('Profil JSON nesnesi olmalı.');
  if (Object.keys(profile).some(key => !['expectedProjectId', 'firebase', 'shopOperatorId'].includes(key))) throw Error('Bilinmeyen profil alanı.');
  const { expectedProjectId, firebase, shopOperatorId } = profile;
  if (typeof expectedProjectId !== 'string' || !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(expectedProjectId)) throw Error('Geçerli bağımsız Firebase proje ID gerekli.');
  if (blocked.has(expectedProjectId)) throw Error('Mevcut canlı veya test projesi bağımsız işletme olarak kullanılamaz.');
  if (!firebase || typeof firebase !== 'object' || Array.isArray(firebase)) throw Error('Firebase istemci konfigürasyonu gerekli.');
  if (Object.keys(firebase).some(key => !required.includes(key) && !optional.includes(key))) throw Error('Yalnız Firebase public istemci alanları kabul edilir. Servis hesabı veya özel anahtar eklemeyin.');
  if (required.some(k => typeof firebase[k] !== 'string' || !firebase[k].trim())) throw Error('Firebase istemci konfigürasyonu eksik.');
  if (firebase.projectId !== expectedProjectId || firebase.authDomain !== expectedProjectId + '.firebaseapp.com') throw Error('Proje kimliği veya Auth alan adı uyuşmuyor.');
  if (![expectedProjectId + '.firebasestorage.app',expectedProjectId + '.appspot.com'].includes(firebase.storageBucket)) throw Error('Storage projesi uyuşmuyor.');
  if (firebase.databaseURL) {
    let url;
    try { url = new URL(firebase.databaseURL); } catch { throw Error('Geçerli veritabanı adresi gerekli.'); }
    if (url.protocol !== 'https:' || ![expectedProjectId + '.firebaseio.com', expectedProjectId + '-default-rtdb.firebaseio.com'].includes(url.hostname) && !new RegExp('^' + expectedProjectId + '-default-rtdb\\.[a-z0-9-]+\\.firebasedatabase\\.app$').test(url.hostname)) throw Error('Realtime Database projesi uyuşmuyor.');
  }
  if (typeof shopOperatorId !== 'string' || !shopOperatorId.trim() || shopOperatorId.includes('/')) throw Error('Bağımsız işletmenin kasa operatör ID gerekli.');
  return { projectId: expectedProjectId };
}
module.exports = { validateProfile };
if (require.main === module) {
  try {
    const name = process.argv[2] || '.mobile-release.local.json';
    const result = validateProfile(JSON.parse(fs.readFileSync(path.resolve(name), 'utf8')));
    process.stdout.write('Bağımsız proje profili biçim kontrolünden geçti: ' + result.projectId + '\nRelease kilidi değişmedi; henüz APK oluşturulmadı.\n');
  } catch (error) {
    process.stderr.write((error instanceof SyntaxError ? 'Profil JSON biçimi geçersiz.' : error.code === 'ENOENT' ? 'Yerel profil dosyası bulunamadı.' : error.message) + '\n');
    process.exitCode = 1;
  }
}
