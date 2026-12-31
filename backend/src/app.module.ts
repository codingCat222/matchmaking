import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { JwtAuthGuard, RolesGuard } from './common/guards';
import configuration from './config/configuration';
import databaseConfig from './config/database.config';
import jwtConfig from './config/jwt.config';
import storageConfig from './config/storage.config';
import { DatabaseModule } from './database/database.module';
import { AcademicLibraryModule } from './modules/academic-library/academic-library.module';
import { AuthModule } from './modules/auth/auth.module';
import { ChatModule } from './modules/chat/chat.module';
import { CommunityPlatformModule } from './modules/community-platform/community-platform.module';
import { ConnectionsModule } from './modules/connections/connections.module';
import { DiscoveryModule } from './modules/discovery/discovery.module';
import { MailModule } from './modules/mail/mail.module';
import { MatchmakingModule } from './modules/matchmaking/matchmaking.module';
import { ProfilesModule } from './modules/profiles/profiles.module';
import { UniversitiesModule } from './modules/universities/universities.module';
import { UsersModule } from './modules/users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration, databaseConfig, jwtConfig, storageConfig],
    }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 120 }]),
    DatabaseModule,
    MailModule,
    AuthModule,
    UsersModule,
    ProfilesModule,
    UniversitiesModule,
    DiscoveryModule,
    MatchmakingModule,
    ConnectionsModule,
    ChatModule,
    AcademicLibraryModule,
    CommunityPlatformModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
