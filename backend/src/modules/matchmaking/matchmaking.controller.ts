import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RelationshipIntention } from '@prisma/client';
import { CurrentUser } from '../../common/decorators';
import { AiMatchmakerService } from './ai-matchmaker.service';
import { SwipeDto, UpdateMatchPreferencesDto } from './dto/matchmaking.dto';
import { MatchmakingService } from './matchmaking.service';

@ApiTags('Matchmaking')
@ApiBearerAuth()
@Controller('matchmaking')
export class MatchmakingController {
  constructor(
    private readonly matchmakingService: MatchmakingService,
    private readonly aiMatchmaker: AiMatchmakerService,
  ) {}

  @Get('ai-match')
  @ApiOperation({ summary: 'Get AI-curated top match with personalized reason and icebreaker' })
  getAiMatch(
    @CurrentUser('sub') userId: string,
    @Query('mode') mode?: RelationshipIntention,
  ) {
    return this.aiMatchmaker.generateAiMatch(userId, mode);
  }

  @Get('recommendations')
  @ApiOperation({ summary: 'Get ranked matchmaking recommendations with compatibility breakdown' })
  getRecommendations(
    @CurrentUser('sub') userId: string,
    @Query('mode') mode?: RelationshipIntention,
  ) {
    return this.matchmakingService.getRecommendations(userId, mode);
  }

  @Post('swipe')
  @ApiOperation({ summary: 'Like or pass on a student; creates a mutual match if reciprocal' })
  swipe(@CurrentUser('sub') userId: string, @Body() dto: SwipeDto) {
    return this.matchmakingService.swipe(userId, dto);
  }

  @Get('matches')
  @ApiOperation({ summary: 'List active mutual matches and like/connect stats' })
  getMyMatches(@CurrentUser('sub') userId: string) {
    return this.matchmakingService.getMyMatches(userId);
  }

  @Delete('matches/:matchId')
  @ApiOperation({ summary: 'Unmatch an active match' })
  unmatch(@CurrentUser('sub') userId: string, @Param('matchId') matchId: string) {
    return this.matchmakingService.unmatch(userId, matchId);
  }

  @Get('preferences')
  @ApiOperation({ summary: 'Get matchmaking preferences' })
  getPreferences(@CurrentUser('sub') userId: string) {
    return this.matchmakingService.getPreferences(userId);
  }

  @Patch('preferences')
  @ApiOperation({ summary: 'Update matchmaking preferences' })
  updatePreferences(@CurrentUser('sub') userId: string, @Body() dto: UpdateMatchPreferencesDto) {
    return this.matchmakingService.updatePreferences(userId, dto);
  }
}
