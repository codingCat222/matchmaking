import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators';
import { UsersService } from './users.service';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('blocked')
  @ApiOperation({ summary: 'List users blocked by current student' })
  listBlocked(@CurrentUser('sub') userId: string) {
    return this.usersService.listBlocked(userId);
  }

  @Post('block/:targetUserId')
  @ApiOperation({ summary: 'Block a user' })
  blockUser(
    @CurrentUser('sub') userId: string,
    @Param('targetUserId') targetUserId: string,
    @Body() body: { reason?: string },
  ) {
    return this.usersService.blockUser(userId, targetUserId, body?.reason);
  }

  @Delete('block/:targetUserId')
  @ApiOperation({ summary: 'Unblock a user' })
  unblockUser(@CurrentUser('sub') userId: string, @Param('targetUserId') targetUserId: string) {
    return this.usersService.unblockUser(userId, targetUserId);
  }

  @Post('deactivate')
  @ApiOperation({ summary: 'Deactivate current account' })
  deactivate(@CurrentUser('sub') userId: string) {
    return this.usersService.deactivate(userId);
  }

  @Delete('me')
  @ApiOperation({ summary: 'Permanently delete current account' })
  deleteAccount(@CurrentUser('sub') userId: string) {
    return this.usersService.deleteAccount(userId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'View a student profile by user ID' })
  findOne(@Param('id') id: string) {
    return this.usersService.findById(id);
  }
}
