import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { ConnectionStatus, ConversationType, NotificationType } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class ChatService {
  constructor(private readonly prisma: PrismaService) {}

  async startDirectConversation(userId: string, targetUserId: string) {
    if (userId === targetUserId) {
      throw new BadRequestException('Cannot start a chat with yourself');
    }

    // Ensure a connection record exists
    const existingConn = await this.prisma.connection.findFirst({
      where: {
        OR: [
          { requesterId: userId, addresseeId: targetUserId },
          { requesterId: targetUserId, addresseeId: userId },
        ],
      },
    });

    if (!existingConn) {
      await this.prisma.connection.create({
        data: {
          requesterId: userId,
          addresseeId: targetUserId,
          status: ConnectionStatus.ACCEPTED,
        },
      });
    }

    // Reuse existing 1-on-1 conversation if one already exists
    const existingConv = await this.prisma.conversation.findFirst({
      where: {
        type: { in: [ConversationType.CONNECTION, ConversationType.MATCH] },
        AND: [
          { participants: { some: { userId } } },
          { participants: { some: { userId: targetUserId } } },
        ],
      },
    });

    if (existingConv) {
      return existingConv;
    }

    const conversation = await this.prisma.conversation.create({
      data: {
        type: ConversationType.CONNECTION,
        participants: {
          create: [{ userId }, { userId: targetUserId }],
        },
      },
    });

    const sender = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { fullName: true },
    });

    await this.prisma.notification.create({
      data: {
        userId: targetUserId,
        type: NotificationType.NEW_MATCH,
        title: 'New Campus Connection!',
        body: `${sender?.fullName ?? 'A student'} connected with you via UniLink Auto-Match.`,
        data: { conversationId: conversation.id },
      },
    });

    return conversation;
  }

  async listConversations(userId: string) {
    return this.prisma.conversation.findMany({
      where: {
        participants: { some: { userId } },
      },
      include: {
        participants: {
          include: {
            user: {
              select: {
                id: true,
                fullName: true,
                isOnline: true,
                profile: { select: { avatarUrl: true, department: true, academicLevel: true } },
              },
            },
          },
        },
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async getMessages(userId: string, conversationId: string) {
    await this.assertParticipant(userId, conversationId);
    return this.prisma.message.findMany({
      where: { conversationId, isDeleted: false },
      include: {
        sender: {
          select: {
            id: true,
            fullName: true,
            profile: { select: { avatarUrl: true } },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
      take: 100,
    });
  }

  async sendMessage(userId: string, conversationId: string, content: string, attachmentUrl?: string) {
    await this.assertParticipant(userId, conversationId);

    const message = await this.prisma.message.create({
      data: {
        conversationId,
        senderId: userId,
        content,
        attachmentUrl,
      },
      include: {
        sender: {
          select: {
            id: true,
            fullName: true,
            profile: { select: { avatarUrl: true } },
          },
        },
      },
    });

    await this.prisma.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });

    const otherParticipants = await this.prisma.conversationParticipant.findMany({
      where: { conversationId, userId: { not: userId } },
    });

    if (otherParticipants.length > 0) {
      await this.prisma.notification.createMany({
        data: otherParticipants.map((p) => ({
          userId: p.userId,
          type: NotificationType.NEW_MESSAGE,
          title: `New message from ${message.sender.fullName}`,
          body: content.slice(0, 120),
          data: { conversationId, messageId: message.id },
        })),
      });
    }

    return message;
  }

  private async assertParticipant(userId: string, conversationId: string) {
    const participant = await this.prisma.conversationParticipant.findUnique({
      where: { conversationId_userId: { conversationId, userId } },
    });
    if (!participant) {
      throw new ForbiddenException('You do not have access to this conversation');
    }
  }
}
