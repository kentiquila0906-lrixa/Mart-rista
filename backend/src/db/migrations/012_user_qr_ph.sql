-- 012: Optional seller static QR Ph code image URL (GCash / Maya P2P settlement)
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS qr_ph_image_url VARCHAR(500);
