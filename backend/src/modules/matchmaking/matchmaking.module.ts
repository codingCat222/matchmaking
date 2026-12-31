import { Module } from '@nestjs/common';
import { AiMatchmakerService } from './ai-matchmaker.service';
import { CompatibilityService } from './compatibility.service';
import { MatchingEngineService } from './matching-engine.service';
import { MatchmakingController } from './matchmaking.controller';
import { MatchmakingService } from './matchmaking.service';

@Module({
  controllers: [MatchmakingController],
  providers: [
    CompatibilityService,
    MatchingEngineService,
    MatchmakingService,
    AiMatchmakerService,
  ],
  exports: [MatchmakingService, CompatibilityService, AiMatchmakerService],
})
export class MatchmakingModule {}
