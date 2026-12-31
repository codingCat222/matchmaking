import { Injectable, NotFoundException } from '@nestjs/common';
import { AccountStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        status: true,
        isEmailVerified: true,
        isStudentVerified: true,
        isOnline: true,
        lastActiveAt: true,
        createdAt: true,
        profile: {
          include: {
            university: true,
            faculty: true,
            department: true,
            academicLevel: true,
          },
        },
        userInterests: {
          include: { interest: true },
        },
      },
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async deactivate(userId: string) {
    await this.prisma.user.update({
      where: { id: userId },
      data: { status: AccountStatus.DEACTIVATED, isOnline: false },
    });
    return { message: 'Account deactivated' };
  }

  async deleteAccount(userId: string) {
    await this.prisma.user.delete({ where: { id: userId } });
    return { message: 'Account permanently deleted' };
  }

  async blockUser(blockerId: string, blockedId: string, reason?: string) {
    await this.prisma.block.upsert({
      where: { blockerId_blockedId: { blockerId, blockedId } },
      update: { reason },
      create: { blockerId, blockedId, reason },
    });

    // Deactivate any active match or connection between them
    await this.prisma.match.updateMany({
      where: {
        OR: [
          { userOneId: blockerId, userTwoId: blockedId },
          { userOneId: blockedId, userTwoId: blockerId },
        ],
      },
      data: { isActive: false, unmatchedAt: new Date() },
    });

    await this.prisma.connection.deleteMany({
      where: {
        OR: [
          { requesterId: blockerId, addresseeId: blockedId },
          { requesterId: blockedId, addresseeId: blockerId },
        ],
      },
    });

    return { message: 'User blocked' };
  }

  async unblockUser(blockerId: string, blockedId: string) {
    await this.prisma.block.deleteMany({
      where: { blockerId, blockedId },
    });
    return { message: 'User unblocked' };
  }

  async listBlocked(blockerId: string) {
    return this.prisma.block.findMany({
      where: { blockerId },
      include: {
        blocked: {
          select: {
            id: true,
            fullName: true,
            profile: { select: { avatarUrl: true } },
          },
        },
      },
    });
  }
}
