import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConnectionStatus, ConversationType, NotificationType } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class ConnectionsService {
  constructor(private readonly prisma: PrismaService) {}

  async sendRequest(requesterId: string, addresseeId: string) {
    if (requesterId === addresseeId) {
      throw new BadRequestException('Cannot connect with yourself');
    }

    const existing = await this.prisma.connection.findFirst({
      where: {
        OR: [
          { requesterId, addresseeId },
          { requesterId: addresseeId, addresseeId: requesterId },
        ],
      },
    });

    if (existing) {
      return existing;
    }

    const connection = await this.prisma.connection.create({
      data: { requesterId, addresseeId, status: ConnectionStatus.PENDING },
    });

    const requester = await this.prisma.user.findUnique({
      where: { id: requesterId },
      select: { fullName: true },
    });

    await this.prisma.notification.create({
      data: {
        userId: addresseeId,
        type: NotificationType.CONNECTION_REQUEST,
        title: 'New Connection Request',
        body: `${requester?.fullName ?? 'A student'} wants to connect with you.`,
        data: { connectionId: connection.id, requesterId },
      },
    });

    return connection;
  }

  async respond(userId: string, connectionId: string, accept: boolean) {
    const conn = await this.prisma.connection.findUnique({ where: { id: connectionId } });
    if (!conn || conn.addresseeId !== userId) {
      throw new NotFoundException('Connection request not found');
    }

    const updated = await this.prisma.connection.update({
      where: { id: connectionId },
      data: { status: accept ? ConnectionStatus.ACCEPTED : ConnectionStatus.DECLINED },
    });

    if (accept) {
      await this.prisma.conversation.create({
        data: {
          type: ConversationType.CONNECTION,
          participants: {
            create: [{ userId: conn.requesterId }, { userId: conn.addresseeId }],
          },
        },
      });

      await this.prisma.notification.create({
        data: {
          userId: conn.requesterId,
          type: NotificationType.CONNECTION_ACCEPTED,
          title: 'Connection Accepted',
          body: 'Your connection request was accepted!',
          data: { connectionId: conn.id },
        },
      });
    }

    return updated;
  }

  async listMyConnections(userId: string) {
    return this.prisma.connection.findMany({
      where: {
        OR: [{ requesterId: userId }, { addresseeId: userId }],
      },
      include: {
        requester: {
          select: {
            id: true,
            fullName: true,
            isOnline: true,
            profile: { select: { avatarUrl: true, department: true, academicLevel: true } },
          },
        },
        addressee: {
          select: {
            id: true,
            fullName: true,
            isOnline: true,
            profile: { select: { avatarUrl: true, department: true, academicLevel: true } },
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async remove(userId: string, connectionId: string) {
    await this.prisma.connection.deleteMany({
      where: {
        id: connectionId,
        OR: [{ requesterId: userId }, { addresseeId: userId }],
      },
    });
    return { message: 'Connection removed' };
  }
}
