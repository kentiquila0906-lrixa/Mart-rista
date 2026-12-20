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

        const screening = screenChatMessage(parsed.data.content);

        const inserted = await query(
          `INSERT INTO messages (room_id, sender_id, content, safety_flagged)
           VALUES ($1, $2, $3, $4)
           RETURNING message_id, room_id, sender_id, content, safety_flagged, created_at`,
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
  });
}

module.exports = { registerChatSocket };
