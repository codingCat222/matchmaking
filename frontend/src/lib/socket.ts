import { io, Socket } from 'socket.io-client';

let socketInstance: Socket | null = null;

export function getChatSocket(): Socket {
  if (!socketInstance) {
    const baseUrl = process.env.NEXT_PUBLIC_SOCKET_URL ?? 'http://localhost:4001';
    socketInstance = io(`${baseUrl}/chat`, {
      transports: ['websocket'],
      autoConnect: true,
    });
  }
  return socketInstance;
}
