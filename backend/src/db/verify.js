const { pool } = require('./pool');

async function verify() {
  try {
    const extRes = await pool.query(
      `SELECT extname, extversion
       FROM pg_extension
       WHERE extname IN ($1, $2)
       ORDER BY extname`,
      ['pgcrypto', 'vector']
    );

    const tablesRes = await pool.query(
      `SELECT tablename
       FROM pg_tables
       WHERE schemaname = $1
       ORDER BY tablename`,
      ['public']
    );

    const vecColRes = await pool.query(
      `SELECT a.attname AS column_name,
              pg_catalog.format_type(a.atttypid, a.atttypmod) AS data_type
       FROM pg_attribute a
       JOIN pg_class c ON a.attrelid = c.oid
       JOIN pg_namespace n ON c.relnamespace = n.oid
       WHERE n.nspname = $1
         AND c.relname = $2
         AND a.attname = $3`,
      ['public', 'listings', 'embedding_vector']
    );

    const hnswRes = await pool.query(
      `SELECT indexname, indexdef
       FROM pg_indexes
       WHERE schemaname = $1
         AND tablename = $2
         AND indexname = $3`,
      ['public', 'listings', 'idx_listings_embedding_hnsw']
    );

    const countsRes = await pool.query(`
      SELECT 'colleges' AS tbl, COUNT(*)::int AS cnt FROM colleges
      UNION ALL SELECT 'courses', COUNT(*)::int FROM courses
      UNION ALL SELECT 'users', COUNT(*)::int FROM users
      UNION ALL SELECT 'listings', COUNT(*)::int FROM listings
      UNION ALL SELECT 'chat_rooms', COUNT(*)::int FROM chat_rooms
      UNION ALL SELECT 'messages', COUNT(*)::int FROM messages
      UNION ALL SELECT 'transactions', COUNT(*)::int FROM transactions
      UNION ALL SELECT 'ratings_reviews', COUNT(*)::int FROM ratings_reviews
      UNION ALL SELECT 'admin_audit_logs', COUNT(*)::int FROM admin_audit_logs
      ORDER BY tbl
    `);

    console.log('=== Extensions ===');
    console.table(extRes.rows);

    console.log('=== Public Tables ===');
    console.log(tablesRes.rows.map((r) => r.tablename).join(', '));

    console.log('=== Vector Column ===');
    console.table(vecColRes.rows);

    console.log('=== HNSW Index ===');
    console.table(hnswRes.rows);

    console.log('=== Row Counts ===');
    console.table(countsRes.rows);
  } catch (err) {
    console.error('[VERIFY FAILED]', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

verify();
