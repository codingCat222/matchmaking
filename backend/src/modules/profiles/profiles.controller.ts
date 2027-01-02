import { Body, Controller, Get, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Public } from '../../common/decorators';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ProfilesService } from './profiles.service';

@ApiTags('Profiles')
@Controller('profiles')
export class ProfilesController {
  constructor(private readonly profilesService: ProfilesService) {}

  @Public()
  @Get('interests')
  @ApiOperation({ summary: 'List all available student interests' })
  listInterests() {
    return this.profilesService.listInterests();
  }

  @ApiBearerAuth()
  @Get('me')
  @ApiOperation({ summary: 'Get authenticated student profile' })
  getMyProfile(@CurrentUser('sub') userId: string) {
    return this.profilesService.getMyProfile(userId);
  }

  @ApiBearerAuth()
  @Patch('me')
  @ApiOperation({ summary: 'Update authenticated student profile and interests' })
  updateMyProfile(@CurrentUser('sub') userId: string, @Body() dto: UpdateProfileDto) {
    return this.profilesService.updateMyProfile(userId, dto);
  }

  @ApiBearerAuth()
  @Patch('location')
  @ApiOperation({ summary: 'Save student real GPS coordinates and readable location label' })
  updateLocation(
    @CurrentUser('sub') userId: string,
    @Body() body: { latitude: number; longitude: number; locationLabel?: string },
  ) {
    return this.profilesService.updateLocation(userId, body);
  }

  @ApiBearerAuth()
  @Post('face-verify')
  @ApiOperation({ summary: 'Verify student face via live camera selfie and upload to Cloudinary' })
  verifyFace(@CurrentUser('sub') userId: string, @Body() body: { imageBase64: string }) {
    return this.profilesService.verifyFaceAndUploadAvatar(userId, body?.imageBase64);
  }
}
