const fs = require('fs');
const path = require('path');
const { pool } = require('./pool');

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

async function runSqlFile(filename) {
  const filePath = path.join(MIGRATIONS_DIR, filename);
  const sql = fs.readFileSync(filePath, 'utf8');
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    await client.query(sql);
    await client.query('COMMIT');
    console.log(`[OK] Executed ${filename}`);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(`[FAIL] Error executing ${filename}:`, err.message);
    throw err;
  } finally {
    client.release();
  }
}

async function main() {
  const mode = process.argv[2] || 'all';

  try {
    if (mode === 'migrate' || mode === 'all') {
      await runSqlFile('001_initial_schema.sql');
      await runSqlFile('003_auth_otp_and_rls.sql');
      await runSqlFile('004_admin_password_auth.sql');
      await runSqlFile('005_moderation_views.sql');
      await runSqlFile('006_student_profile_fields.sql');
      await runSqlFile('007_student_passwords_and_verification.sql');
      await runSqlFile('008_chat_social_features.sql');
      await runSqlFile('009_roles_and_subject_tags.sql');
      await runSqlFile('010_listing_dept_qty_and_soft_remove.sql');
      await runSqlFile('011_multi_images_and_reviews.sql');
      await runSqlFile('012_user_qr_ph.sql');
      await runSqlFile('013_ndmu_meetup_zones.sql');
      await runSqlFile('014_listing_course_tags.sql');
    }
    if (mode === 'seed' || mode === 'all') {
      await runSqlFile('002_seed_ndmu.sql');
    }
    if (!['migrate', 'seed', 'all'].includes(mode)) {
      console.error(`Unknown mode "${mode}". Use: migrate | seed | all`);
      process.exitCode = 1;
    }
  } catch {
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

main();
