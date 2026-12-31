import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  ConversationType,
  NotificationType,
  RelationshipIntention,
  SwipeAction,
} from '@prisma/client';
import { calculateAge } from '../../common/utils/age.util';
import { PrismaService } from '../../database/prisma.service';
import { SwipeDto, UpdateMatchPreferencesDto } from './dto/matchmaking.dto';
import { MatchingEngineService } from './matching-engine.service';

@Injectable()
export class MatchmakingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly matchingEngine: MatchingEngineService,
  ) {}

  async getRecommendations(userId: string, mode?: RelationshipIntention) {
    return this.matchingEngine.generateRecommendations(userId, mode);
  }

  async swipe(userId: string, dto: SwipeDto) {
    if (userId === dto.targetUserId) {
      throw new BadRequestException('You cannot swipe on yourself');
    }

    await this.prisma.like.upsert({
      where: { fromUserId_toUserId: { fromUserId: userId, toUserId: dto.targetUserId } },
      update: { action: dto.action },
      create: {
        fromUserId: userId,
        toUserId: dto.targetUserId,
        action: dto.action,
      },
    });

    if (dto.action === SwipeAction.PASS) {
      return { isMutualMatch: false };
    }

    // Check if the other student already liked this user
    const reciprocal = await this.prisma.like.findUnique({
      where: {
        fromUserId_toUserId: { fromUserId: dto.targetUserId, toUserId: userId },
      },
    });

    if (!reciprocal || reciprocal.action !== SwipeAction.LIKE) {
      return { isMutualMatch: false };
    }

    // Mutual match! Order IDs deterministically
    const [userOneId, userTwoId] = [userId, dto.targetUserId].sort();
    const rec = await this.prisma.matchRecommendation.findFirst({
      where: {
        OR: [
          { userId, recommendedUserId: dto.targetUserId },
          { userId: dto.targetUserId, recommendedUserId: userId },
        ],
      },
    });

    const match = await this.prisma.match.upsert({
      where: { userOneId_userTwoId: { userOneId, userTwoId } },
      update: { isActive: true, unmatchedAt: null },
      create: {
        userOneId,
        userTwoId,
        compatibilityScore: rec?.compatibilityScore ?? 85,
        isActive: true,
      },
      include: {
        userOne: {
          select: {
            id: true,
            fullName: true,
            profile: { select: { avatarUrl: true, department: true, academicLevel: true } },
          },
        },
        userTwo: {
          select: {
            id: true,
            fullName: true,
            profile: { select: { avatarUrl: true, department: true, academicLevel: true } },
          },
        },
      },
    });

    // Ensure a private MATCH conversation exists
    let conversation = await this.prisma.conversation.findFirst({
      where: { matchId: match.id },
    });

    if (!conversation) {
      conversation = await this.prisma.conversation.create({
        data: {
          type: ConversationType.MATCH,
          matchId: match.id,
          participants: {
            create: [{ userId: userOneId }, { userId: userTwoId }],
          },
        },
      });
    }

    // Notify both students
    await this.prisma.notification.createMany({
      data: [
        {
          userId: userOneId,
          type: NotificationType.NEW_MATCH,
          title: "It's a Match!",
          body: `You and ${match.userTwo.fullName} liked each other. Say hello!`,
          data: { matchId: match.id, conversationId: conversation.id },
        },
        {
          userId: userTwoId,
          type: NotificationType.NEW_MATCH,
          title: "It's a Match!",
          body: `You and ${match.userOne.fullName} liked each other. Say hello!`,
          data: { matchId: match.id, conversationId: conversation.id },
        },
      ],
    });

    return {
      isMutualMatch: true,
      match,
      conversationId: conversation.id,
    };
  }

  async getMyMatches(userId: string) {
    const [matches, likesReceivedCount, connectionsCount] = await Promise.all([
      this.prisma.match.findMany({
        where: {
          isActive: true,
          OR: [{ userOneId: userId }, { userTwoId: userId }],
        },
        include: {
          userOne: {
            include: {
              profile: {
                include: { department: true, academicLevel: true, faculty: true },
              },
            },
          },
          userTwo: {
            include: {
              profile: {
                include: { department: true, academicLevel: true, faculty: true },
              },
            },
          },
          conversations: { select: { id: true }, take: 1 },
        },
        orderBy: { matchedAt: 'desc' },
      }),
      this.prisma.like.count({
        where: { toUserId: userId, action: SwipeAction.LIKE },
      }),
      this.prisma.connection.count({
        where: {
          status: 'ACCEPTED',
          OR: [{ requesterId: userId }, { addresseeId: userId }],
        },
      }),
    ]);

    const items = matches.map((m) => {
      const other = m.userOneId === userId ? m.userTwo : m.userOne;
      return {
        matchId: m.id,
        matchedAt: m.matchedAt,
        compatibilityScore: Math.round(m.compatibilityScore),
        conversationId: m.conversations[0]?.id ?? null,
        student: {
          userId: other.id,
          fullName: other.fullName,
          age: other.profile?.dateOfBirth ? calculateAge(other.profile.dateOfBirth) : null,
          avatarUrl: other.profile?.avatarUrl ?? null,
          departmentName: other.profile?.department?.name ?? '',
          academicLevel: other.profile?.academicLevel?.levelNumber ?? 100,
          isOnline: other.isOnline,
          isVerified: other.isStudentVerified,
        },
      };
    });

    return {
      likesReceivedCount,
      connectionsCount,
      totalMatches: items.length,
      items,
    };
  }

  async unmatch(userId: string, matchId: string) {
    const match = await this.prisma.match.findUnique({ where: { id: matchId } });
    if (!match || (match.userOneId !== userId && match.userTwoId !== userId)) {
      throw new NotFoundException('Match not found');
    }
    await this.prisma.match.update({
      where: { id: matchId },
      data: { isActive: false, unmatchedAt: new Date() },
    });
    return { message: 'Unmatched successfully' };
  }

  async getPreferences(userId: string) {
    return this.prisma.matchPreference.findUnique({ where: { userId } });
  }

  async updatePreferences(userId: string, dto: UpdateMatchPreferencesDto) {
    return this.prisma.matchPreference.upsert({
      where: { userId },
      update: dto,
      create: { userId, ...dto },
    });
  }
}
