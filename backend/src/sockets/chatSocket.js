const { z } = require('zod');
const { query } = require('../db/pool');
const { verifySocketJwt } = require('../middleware/authJwt');
const { screenChatMessage } = require('../services/contactScreener');

const joinRoomSchema = z.object({
  room_id: z.string().uuid(),
});

const sendMessageSchema = z.object({
  room_id: z.string().uuid(),
  content: z.string().trim().min(1).max(1500),
});

const unsendSchema = z.object({
  room_id: z.string().uuid(),
  message_id: z.string().uuid(),
});

async function verifyRoomParticipant(roomId, userId) {
  const res = await query(
    `SELECT room_id, listing_id, buyer_id, seller_id
     FROM chat_rooms
     WHERE room_id = $1`,
    [roomId]
  );
  if (res.rows.length === 0) return null;
  const room = res.rows[0];
  if (room.buyer_id !== userId && room.seller_id !== userId) {
    return null;
  }
  return room;
}

async function isConversationBlocked(userA, userB) {
  const res = await query(
    `SELECT 1 FROM user_blocks
     WHERE (blocker_id = $1 AND blocked_id = $2)
        OR (blocker_id = $2 AND blocked_id = $1)
     LIMIT 1`,
    [userA, userB]
  );
  return res.rows.length > 0;
}

function registerChatSocket(io) {
  // Strict JWT handshake auth (Phase 6 lock-in; blocks suspended accounts immediately)
  io.use(async (socket, next) => {
    try {
      const rawToken =
        socket.handshake.auth?.token ||
        socket.handshake.headers['authorization'];
      const user = await verifySocketJwt(rawToken);
      socket.user = user;
      return next();
    } catch (err) {
      return next(new Error(err.message || 'Socket authentication failed.'));
    }
  });

  io.on('connection', (socket) => {
    socket.on('join_room', async (payload, ack) => {
      try {
        const parsed = joinRoomSchema.safeParse(payload);
        if (!parsed.success) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Valid room_id UUID required.' });
          return;
        }

        const room = await verifyRoomParticipant(parsed.data.room_id, socket.user.user_id);
        if (!room) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Listing-bound chat room not found or access denied.' });
          return;
        }

        const channel = `room:${room.room_id}`;
        await socket.join(channel);
        if (typeof ack === 'function') ack({ ok: true, room_id: room.room_id, listing_id: room.listing_id });
      } catch (err) {
        if (typeof ack === 'function') ack({ ok: false, error: err.message });
      }
    });

    socket.on('send_message', async (payload, ack) => {
      try {
        const parsed = sendMessageSchema.safeParse(payload);
        if (!parsed.success) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Valid room_id and message content required.' });
          return;
        }

        const room = await verifyRoomParticipant(parsed.data.room_id, socket.user.user_id);
        if (!room) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Access denied to this chat room.' });
          return;
        }

        const peerId = room.buyer_id === socket.user.user_id ? room.seller_id : room.buyer_id;
        if (await isConversationBlocked(socket.user.user_id, peerId)) {
          if (typeof ack === 'function') {
            ack({ ok: false, error: 'Cannot send message. This conversation is blocked.' });
          }
          return;
        }

        const screening = screenChatMessage(parsed.data.content);

        const inserted = await query(
          `INSERT INTO messages (room_id, sender_id, content, safety_flagged, delivered_at)
           VALUES ($1, $2, $3, $4, NOW())
           RETURNING message_id, room_id, sender_id, content, safety_flagged, delivered_at, read_at, unsent_at, created_at`,
          [room.room_id, socket.user.user_id, parsed.data.content, screening.safetyFlagged]
        );

        const messagePayload = {
          ...inserted.rows[0],
          sender_name: socket.user.full_name,
        };

        const channel = `room:${room.room_id}`;
        io.to(channel).emit('new_message', messagePayload);

        if (screening.safetyFlagged) {
          io.to(channel).emit('safety_warning', {
            room_id: room.room_id,
            message_id: messagePayload.message_id,
            categories: screening.matchedCategories,
            warning: screening.warningMessage,
          });
        }

        if (typeof ack === 'function') {
          ack({ ok: true, message: messagePayload, safety_flagged: screening.safetyFlagged });
        }
      } catch (err) {
        if (typeof ack === 'function') ack({ ok: false, error: err.message });
      }
    });

    socket.on('mark_read', async (payload, ack) => {
      try {
        const parsed = joinRoomSchema.safeParse(payload);
        if (!parsed.success) return;

        const room = await verifyRoomParticipant(parsed.data.room_id, socket.user.user_id);
        if (!room) return;

        const updated = await query(
          `UPDATE messages
           SET read_at = NOW()
           WHERE room_id = $1 AND sender_id <> $2 AND read_at IS NULL
           RETURNING message_id, read_at`,
          [room.room_id, socket.user.user_id]
        );

        if (updated.rows.length > 0) {
          io.to(`room:${room.room_id}`).emit('messages_read', {
            room_id: room.room_id,
            reader_id: socket.user.user_id,
            read_at: updated.rows[0].read_at,
          });
        }
        if (typeof ack === 'function') ack({ ok: true, count: updated.rows.length });
      } catch (err) {
        if (typeof ack === 'function') ack({ ok: false, error: err.message });
      }
    });

    socket.on('unsend_message', async (payload, ack) => {
      try {
        const parsed = unsendSchema.safeParse(payload);
        if (!parsed.success) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Invalid unsend payload.' });
          return;
        }

        const updated = await query(
          `UPDATE messages
           SET content = 'Message unsent', unsent_at = NOW()
           WHERE message_id = $1 AND room_id = $2 AND sender_id = $3
           RETURNING message_id, room_id, content, unsent_at`,
          [parsed.data.message_id, parsed.data.room_id, socket.user.user_id]
        );
        if (updated.rows.length === 0) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Cannot unsend this message.' });
          return;
        }

        io.to(`room:${parsed.data.room_id}`).emit('message_unsent', updated.rows[0]);
        if (typeof ack === 'function') ack({ ok: true, message: updated.rows[0] });
      } catch (err) {
        if (typeof ack === 'function') ack({ ok: false, error: err.message });
      }
    });
  });
}

module.exports = { registerChatSocket };
