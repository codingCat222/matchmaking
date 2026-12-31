import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CommunityScope, ReportTargetType, UserRole } from '@prisma/client';
import { CurrentUser, Public, Roles } from '../../common/decorators';
import { PrismaService } from '../../database/prisma.service';
import { MailService } from '../mail/mail.service';

@ApiTags('Study Groups')
@Controller('study-groups')
export class StudyGroupsController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'List study groups by department or course' })
  list(@Query('departmentId') departmentId?: string, @Query('courseId') courseId?: string) {
    return this.prisma.studyGroup.findMany({
      where: {
        ...(departmentId ? { departmentId } : {}),
        ...(courseId ? { courseId } : {}),
      },
      include: {
        department: true,
        course: true,
        creator: { select: { id: true, fullName: true } },
        _count: { select: { members: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  @ApiBearerAuth()
  @Post()
  create(
    @CurrentUser('sub') userId: string,
    @Body()
    body: {
      name: string;
      description?: string;
      universityId: string;
      departmentId?: string;
      courseId?: string;
      meetingLink?: string;
    },
  ) {
    return this.prisma.studyGroup.create({
      data: {
        ...body,
        creatorId: userId,
        members: { create: { userId, role: 'ADMIN' } },
      },
    });
  }

  @ApiBearerAuth()
  @Post(':id/join')
  join(@CurrentUser('sub') userId: string, @Param('id') studyGroupId: string) {
    return this.prisma.groupMember.upsert({
      where: { studyGroupId_userId: { studyGroupId, userId } },
      update: {},
      create: { studyGroupId, userId, role: 'MEMBER' },
    });
  }
}

@ApiTags('Communities & Feed')
@Controller('communities')
export class CommunitiesController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  list(@Query('scope') scope?: CommunityScope) {
    return this.prisma.community.findMany({
      where: scope ? { scope } : undefined,
      include: {
        department: true,
        faculty: true,
        _count: { select: { members: true, posts: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  @ApiBearerAuth()
  @Post(':id/join')
  join(@CurrentUser('sub') userId: string, @Param('id') communityId: string) {
    return this.prisma.communityMember.upsert({
      where: { communityId_userId: { communityId, userId } },
      update: {},
      create: { communityId, userId, role: 'MEMBER' },
    });
  }
}

@ApiTags('Communities & Feed')
@Controller('posts')
export class PostsController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'List student activity feed posts with reactions and comments' })
  list(@Query('communityId') communityId?: string) {
    return this.prisma.post.findMany({
      where: communityId ? { communityId } : undefined,
      include: {
        author: {
          select: {
            id: true,
            fullName: true,
            isStudentVerified: true,
            profile: {
              select: {
                avatarUrl: true,
                department: { select: { name: true, code: true } },
                faculty: { select: { name: true } },
                academicLevel: { select: { levelNumber: true, label: true } },
              },
            },
          },
        },
        community: { select: { id: true, name: true } },
        reactions: { select: { userId: true } },
        comments: {
          include: {
            author: {
              select: {
                id: true,
                fullName: true,
                isStudentVerified: true,
                profile: {
                  select: {
                    avatarUrl: true,
                    department: { select: { name: true, code: true } },
                    academicLevel: { select: { levelNumber: true } },
                  },
                },
              },
            },
          },
          orderBy: { createdAt: 'asc' },
          take: 50,
        },
        _count: { select: { reactions: true, comments: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
  }

  @ApiBearerAuth()
  @Post()
  create(
    @CurrentUser('sub') authorId: string,
    @Body() body: { content: string; imageUrl?: string; tag?: string; communityId?: string },
  ) {
    return this.prisma.post.create({
      data: { authorId, ...body },
    });
  }

  @ApiBearerAuth()
  @Post(':id/react')
  @ApiOperation({ summary: 'Toggle like reaction on a post' })
  async react(@CurrentUser('sub') userId: string, @Param('id') postId: string) {
    const existing = await this.prisma.postReaction.findUnique({
      where: { postId_userId: { postId, userId } },
    });
    if (existing) {
      await this.prisma.postReaction.delete({ where: { id: existing.id } });
      return { liked: false };
    }
    await this.prisma.postReaction.upsert({
      where: { postId_userId: { postId, userId } },
      update: {},
      create: { postId, userId, type: 'LIKE' },
    });
    return { liked: true };
  }

  @Public()
  @Get(':id/comments')
  @ApiOperation({ summary: 'List comments on a post' })
  listComments(@Param('id') postId: string) {
    return this.prisma.comment.findMany({
      where: { postId },
      include: {
        author: {
          select: {
            id: true,
            fullName: true,
            isStudentVerified: true,
            profile: {
              select: {
                avatarUrl: true,
                department: { select: { name: true, code: true } },
                academicLevel: { select: { levelNumber: true } },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  @ApiBearerAuth()
  @Post(':id/comments')
  @ApiOperation({ summary: 'Add a comment to a post' })
  async addComment(
    @CurrentUser('sub') authorId: string,
    @Param('id') postId: string,
    @Body() body: { content: string },
  ) {
    const content = (body?.content ?? '').trim();
    if (!content) {
      return { error: 'Comment cannot be empty' };
    }

    const comment = await this.prisma.comment.create({
      data: { postId, authorId, content },
      include: {
        author: {
          select: {
            id: true,
            fullName: true,
            isStudentVerified: true,
            profile: {
              select: {
                avatarUrl: true,
                department: { select: { name: true, code: true } },
                academicLevel: { select: { levelNumber: true } },
              },
            },
          },
        },
      },
    });

    const post = await this.prisma.post.findUnique({
      where: { id: postId },
      select: { authorId: true },
    });
    if (post && post.authorId !== authorId) {
      await this.prisma.notification.create({
        data: {
          userId: post.authorId,
          type: 'NEW_COMMENT',
          title: `${comment.author.fullName} commented on your post`,
          body: content.slice(0, 120),
          data: { postId, commentId: comment.id },
        },
      });
    }

    return comment;
  }
}

@ApiTags('Notifications')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  list(@CurrentUser('sub') userId: string) {
    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 40,
    });
  }

  @Patch(':id/read')
  markRead(@CurrentUser('sub') userId: string, @Param('id') id: string) {
    return this.prisma.notification.updateMany({
      where: { id, userId },
      data: { isRead: true },
    });
  }
}

@ApiTags('Reports')
@ApiBearerAuth()
@Controller('reports')
export class ReportsController {
  constructor(private readonly prisma: PrismaService) {}

  @Post()
  create(
    @CurrentUser('sub') reporterId: string,
    @Body()
    body: {
      reportedUserId?: string;
      targetType: ReportTargetType;
      targetId: string;
      reason: string;
      details?: string;
    },
  ) {
    return this.prisma.report.create({
      data: { reporterId, ...body },
    });
  }
}

@ApiTags('Admin Dashboard')
@ApiBearerAuth()
@Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.CONTENT_MODERATOR)
@Controller('admin')
export class AdminController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
  ) {}

  @Post('send-email')
  @ApiOperation({ summary: 'Send a Primary-inbox UniConnect email with flyer at the top' })
  sendAnnouncementEmail(
    @Body()
    body: {
      to: string;
      recipientName?: string;
      subject: string;
      message: string;
      flyerUrl?: string;
    },
  ) {
    return this.mailService.sendAnnouncementEmail(body);
  }

  @Get('overview')
  @ApiOperation({ summary: 'Get administrative dashboard KPI overview (SRS 13)' })
  async overview() {
    const [
      totalStudents,
      verifiedStudents,
      activeStudents,
      totalMatches,
      totalMessages,
      uploadedMaterials,
      pendingMaterials,
      pendingReports,
      activeStudyGroups,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { isStudentVerified: true } }),
      this.prisma.user.count({ where: { isOnline: true } }),
      this.prisma.match.count({ where: { isActive: true } }),
      this.prisma.message.count(),
      this.prisma.material.count(),
      this.prisma.material.count({ where: { status: 'PENDING' } }),
      this.prisma.report.count({ where: { status: 'PENDING' } }),
      this.prisma.studyGroup.count(),
    ]);

    return {
      totalStudents,
      verifiedStudents,
      activeStudents,
      totalMatches,
      totalMessages,
      uploadedMaterials,
      pendingMaterials,
      pendingReports,
      activeStudyGroups,
    };
  }

  @Get('students')
  listStudents() {
    return this.prisma.user.findMany({
      include: {
        profile: {
          include: { department: true, academicLevel: true, faculty: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  @Patch('students/:id/verify')
  verifyStudent(@Param('id') id: string) {
    return this.prisma.user.update({
      where: { id },
      data: { isStudentVerified: true, role: UserRole.VERIFIED_STUDENT },
    });
  }

  @Get('reports')
  listReports() {
    return this.prisma.report.findMany({
      include: {
        reporter: { select: { id: true, fullName: true } },
        reportedUser: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
