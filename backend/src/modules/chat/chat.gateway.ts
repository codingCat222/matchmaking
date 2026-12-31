import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { ChatService } from './chat.service';

@WebSocketGateway({
  cors: { origin: '*' },
  namespace: '/chat',
})
export class ChatGateway {
  @WebSocketServer()
  server: Server;

  constructor(private readonly chatService: ChatService) {}

  @SubscribeMessage('join_conversation')
  handleJoin(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { conversationId: string },
  ) {
    client.join(data.conversationId);
    return { joined: data.conversationId };
  }

  @SubscribeMessage('typing')
  handleTyping(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { conversationId: string; userId: string; isTyping: boolean },
  ) {
    client.to(data.conversationId).emit('user_typing', data);
  }

  @SubscribeMessage('send_message')
  async handleMessage(
    @MessageBody()
    data: {
      conversationId: string;
      userId: string;
      content: string;
      attachmentUrl?: string;
    },
  ) {
    const msg = await this.chatService.sendMessage(
      data.userId,
      data.conversationId,
      data.content,
      data.attachmentUrl,
    );
    this.server.to(data.conversationId).emit('new_message', msg);
    return msg;
  }

  // WebRTC Video / Voice Call Signaling
  @SubscribeMessage('call_offer')
  handleCallOffer(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    data: {
      conversationId: string;
      fromUserId: string;
      callerName: string;
      callerAvatar?: string | null;
      callType: 'video' | 'audio';
      offer: any;
    },
  ) {
    client.to(data.conversationId).emit('incoming_call', data);
  }

  @SubscribeMessage('call_answer')
  handleCallAnswer(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { conversationId: string; answer: any },
  ) {
    client.to(data.conversationId).emit('call_answered', data);
  }

  @SubscribeMessage('ice_candidate')
  handleIceCandidate(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { conversationId: string; candidate: any },
  ) {
    client.to(data.conversationId).emit('ice_candidate', data);
  }

  @SubscribeMessage('call_reject')
  handleCallReject(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { conversationId: string },
  ) {
    client.to(data.conversationId).emit('call_rejected', data);
  }

  @SubscribeMessage('call_end')
  handleCallEnd(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { conversationId: string },
  ) {
    client.to(data.conversationId).emit('call_ended', data);
  }
}
