const http = require('http');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { Server } = require('socket.io');

require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const { query } = require('./db/pool');
const { devAuth } = require('./middleware/devAuth');
const { generalApiLimiter } = require('./middleware/rateLimiters');
const academicRoutes = require('./routes/academic');
const listingsRoutes = require('./routes/listings');
const searchRoutes = require('./routes/search');
const chatRoutes = require('./routes/chat');
const transactionsRoutes = require('./routes/transactions');
const adminRoutes = require('./routes/admin');
const { registerChatSocket } = require('./sockets/chatSocket');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  },
});

registerChatSocket(io);

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(generalApiLimiter);

app.get('/health', async (_req, res) => {
  try {
    await query('SELECT 1 AS ok');
    return res.json({ status: 'ok', service: 'ndmu-mart-rista-backend' });
  } catch (err) {
    return res.status(503).json({ status: 'error', error: err.message });
  }
});

app.use('/api/academic', academicRoutes);
app.use('/api/listings', devAuth, listingsRoutes);
app.use('/api/search', devAuth, searchRoutes);
app.use('/api/chat', devAuth, chatRoutes);
app.use('/api/transactions', devAuth, transactionsRoutes);
app.use('/api/admin', devAuth, adminRoutes);

app.use((err, _req, res, _next) => {
  console.error('[API ERROR]', err.message);
  return res.status(err.statusCode || 500).json({
    error: err.message || 'Internal server error.',
  });
});

const PORT = Number(process.env.PORT || 5000);

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`NDMU Mart-rista Backend running on http://localhost:${PORT}`);
  });
}

module.exports = { app, server, io };
