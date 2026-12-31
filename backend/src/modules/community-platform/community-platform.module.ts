import { Module } from '@nestjs/common';
import {
  AdminController,
  CommunitiesController,
  NotificationsController,
  PostsController,
  ReportsController,
  StudyGroupsController,
} from './community-platform.controllers';

@Module({
  controllers: [
    StudyGroupsController,
    CommunitiesController,
    PostsController,
    NotificationsController,
    ReportsController,
    AdminController,
  ],
})
export class CommunityPlatformModule {}
