import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Public } from '../../common/decorators';
import { AuthService } from './auth.service';
import { ChangePasswordDto, LoginDto, RefreshTokenDto, RegisterDto } from './dto/auth.dto';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('register')
  @ApiOperation({ summary: 'Register a new student account' })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Public()
  @Post('login')
  @ApiOperation({ summary: 'Log in with email and password' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Public()
  @Post('refresh')
  @ApiOperation({ summary: 'Rotate refresh token and obtain new JWT access token' })
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto.refreshToken);
  }

  @ApiBearerAuth()
  @Post('logout')
  @ApiOperation({ summary: 'Log out and revoke refresh token' })
  logout(@CurrentUser('sub') userId: string, @Body() body: { refreshToken?: string }) {
    return this.authService.logout(userId, body?.refreshToken);
  }

  @ApiBearerAuth()
  @Post('change-password')
  @ApiOperation({ summary: 'Change authenticated user password' })
  changePassword(@CurrentUser('sub') userId: string, @Body() dto: ChangePasswordDto) {
    return this.authService.changePassword(userId, dto);
  }

  @ApiBearerAuth()
  @Get('me')
  @ApiOperation({ summary: 'Get authenticated student account and profile' })
  me(@CurrentUser('sub') userId: string) {
    return this.authService.me(userId);
  }

  @ApiBearerAuth()
  @Post('passkey/register-options')
  @ApiOperation({ summary: 'Get WebAuthn Face ID / Touch ID registration challenge' })
  passkeyRegisterOptions(@CurrentUser('sub') userId: string) {
    return this.authService.getPasskeyRegisterOptions(userId);
  }

  @ApiBearerAuth()
  @Post('passkey/register-verify')
  @ApiOperation({ summary: 'Verify and save device Face ID / Touch ID passkey' })
  passkeyRegisterVerify(
    @CurrentUser('sub') userId: string,
    @Body()
    body: {
      credentialId: string;
      publicKey: string;
      deviceName?: string;
      clientDataJSON: string;
    },
  ) {
    return this.authService.verifyPasskeyRegistration(userId, body);
  }

  @Public()
  @Post('passkey/login-options')
  @ApiOperation({ summary: 'Get WebAuthn Face ID / Touch ID login challenge' })
  passkeyLoginOptions(@Body() body: { email?: string }) {
    return this.authService.getPasskeyLoginOptions(body?.email);
  }

  @Public()
  @Post('passkey/login-verify')
  @ApiOperation({ summary: 'Sign in with native Face ID / Touch ID passkey' })
  passkeyLoginVerify(@Body() body: { credentialId: string; clientDataJSON: string }) {
    return this.authService.verifyPasskeyLogin(body);
  }
}
