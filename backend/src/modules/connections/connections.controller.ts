import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators';
import { ConnectionsService } from './connections.service';

@ApiTags('Connections')
@ApiBearerAuth()
@Controller('connections')
export class ConnectionsController {
  constructor(private readonly connectionsService: ConnectionsService) {}

  @Get()
  @ApiOperation({ summary: 'List student connections and pending requests' })
  list(@CurrentUser('sub') userId: string) {
    return this.connectionsService.listMyConnections(userId);
  }

  @Post(':targetUserId')
  @ApiOperation({ summary: 'Send a connection request' })
  send(@CurrentUser('sub') userId: string, @Param('targetUserId') targetUserId: string) {
    return this.connectionsService.sendRequest(userId, targetUserId);
  }

  @Patch(':connectionId')
  @ApiOperation({ summary: 'Accept or decline a connection request' })
  respond(
    @CurrentUser('sub') userId: string,
    @Param('connectionId') connectionId: string,
    @Body() body: { accept: boolean },
  ) {
    return this.connectionsService.respond(userId, connectionId, Boolean(body?.accept));
  }

  @Delete(':connectionId')
  @ApiOperation({ summary: 'Remove an existing connection' })
  remove(@CurrentUser('sub') userId: string, @Param('connectionId') connectionId: string) {
    return this.connectionsService.remove(userId, connectionId);
  }
}
