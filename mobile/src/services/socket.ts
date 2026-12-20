import { io, Socket } from 'socket.io-client';

const SOCKET_URL = (process.env.EXPO_PUBLIC_SOCKET_URL || 'http://192.168.100.39:5000').replace(/\/$/, '');

export function createChatSocket(devUserId: string): Socket {
  return io(SOCKET_URL, {
    transports: ['websocket'],
    auth: { devUserId },
    reconnection: true,
    reconnectionAttempts: 5,
  });
}
