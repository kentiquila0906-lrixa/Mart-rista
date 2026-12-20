const cloudinary = require('cloudinary').v2;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

const ALLOWED_IMAGE_FORMATS = 'jpg,jpeg,png,webp';
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB cap per ndmu-security-hardening

function generateSignedUploadParams(folder = 'mart-rista/listings') {
  if (
    !process.env.CLOUDINARY_CLOUD_NAME ||
    !process.env.CLOUDINARY_API_KEY ||
    !process.env.CLOUDINARY_API_SECRET
  ) {
    const err = new Error('Cloudinary credentials are not configured on the server.');
    err.statusCode = 500;
    throw err;
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const paramsToSign = {
    folder,
    timestamp,
    allowed_formats: ALLOWED_IMAGE_FORMATS,
  };

  const signature = cloudinary.utils.api_sign_request(
    paramsToSign,
    process.env.CLOUDINARY_API_SECRET
  );

  return {
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    timestamp,
    signature,
    folder,
    allowed_formats: ALLOWED_IMAGE_FORMATS,
    max_file_size: MAX_UPLOAD_BYTES,
  };
}

module.exports = {
  generateSignedUploadParams,
  MAX_UPLOAD_BYTES,
};
