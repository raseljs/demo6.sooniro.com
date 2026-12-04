// Where uploaded photos and videos are kept.
//  - Your computer, cPanel or a VPS: the backend's uploads/ folder (served at /uploads/...).
//  - Hostinger Node.js apps: every deploy replaces the app folder, so set UPLOADS_DIR to a folder outside
//    it (e.g. /home/USER/domains/api.yourshop.com/uploads) and new photos are kept between deploys.
//  - Vercel: files cannot be saved on the server there, so they go to Vercel Blob
//    (used automatically when the BLOB_READ_WRITE_TOKEN environment variable is set).
const fs = require('fs');
const path = require('path');

// photos that ship with the code (demo data, banners) — always served
const BUNDLED_ROOT = path.join(__dirname, '..', '..', 'uploads');
// where new uploads are written
const UPLOAD_ROOT = process.env.UPLOADS_DIR ? path.resolve(process.env.UPLOADS_DIR) : BUNDLED_ROOT;
const useBlob = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);

/**
 * Save a file and return the address to store in the database.
 * @param {string} relPath  e.g. '2026/11/iphone-ab12c.jpg'
 */
async function saveUpload(relPath, buf, contentType) {
  if (useBlob()) {
    const { put } = require('@vercel/blob');
    const blob = await put(`uploads/${relPath}`, buf, {
      access: 'public',
      contentType,
      addRandomSuffix: false, // the file name already ends with a random token
      cacheControlMaxAge: 60 * 60 * 24 * 365,
    });
    return blob.url;
  }
  const file = path.join(UPLOAD_ROOT, relPath);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, buf);
  return `/uploads/${relPath}`;
}

module.exports = { saveUpload, useBlob, UPLOAD_ROOT, BUNDLED_ROOT };
