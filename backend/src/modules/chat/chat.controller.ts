import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators';
import { ChatGateway } from './chat.gateway';
import { ChatService } from './chat.service';

@ApiTags('Chat')
@ApiBearerAuth()
@Controller('chat')
export class ChatController {
  constructor(
    private readonly chatService: ChatService,
    private readonly chatGateway: ChatGateway,
  ) {}

  @Get('conversations')
  @ApiOperation({ summary: 'List authenticated user conversations' })
  listConversations(@CurrentUser('sub') userId: string) {
    return this.chatService.listConversations(userId);
  }

  @Post('direct/:targetUserId')
  @ApiOperation({ summary: 'Connect with a student and open or create a direct conversation' })
  startDirect(
    @CurrentUser('sub') userId: string,
    @Param('targetUserId') targetUserId: string,
  ) {
    return this.chatService.startDirectConversation(userId, targetUserId);
  }

  @Get('conversations/:id/messages')
  @ApiOperation({ summary: 'List messages in a conversation' })
  getMessages(@CurrentUser('sub') userId: string, @Param('id') id: string) {
    return this.chatService.getMessages(userId, id);
  }

  @Post('conversations/:id/messages')
  @ApiOperation({ summary: 'Send a message in a conversation and broadcast via WebSocket' })
  async sendMessage(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Body() body: { content: string; attachmentUrl?: string },
  ) {
    const message = await this.chatService.sendMessage(
      userId,
      id,
      body.content,
      body.attachmentUrl,
    );
    this.chatGateway.server?.to(id).emit('new_message', message);
    return message;
  }
}
