import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Gender, RelationshipIntention } from '@prisma/client';
import {
  IsDateString,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'Adaeze Okafor' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName: string;

  @ApiProperty({ example: 'student@students.uniosun.edu.ng' })
  @IsEmail()
  email: string;

  @ApiProperty({ minLength: 8, example: 'Password123!' })
  @IsString()
  @MinLength(8)
  @MaxLength(100)
  password: string;

  @ApiProperty({ enum: Gender })
  @IsEnum(Gender)
  gender: Gender;

  @ApiProperty({ example: '2005-04-12' })
  @IsDateString()
  dateOfBirth: string;

  @ApiProperty()
  @IsString()
  universityId: string;

  @ApiProperty()
  @IsString()
  facultyId: string;

  @ApiProperty()
  @IsString()
  departmentId: string;

  @ApiProperty()
  @IsString()
  academicLevelId: string;

  @ApiProperty({ example: 'UNI/2025/SEN/0123' })
  @IsString()
  @MinLength(4, { message: 'Valid UNIOSUN matriculation number is required' })
  @MaxLength(40)
  matricNumber: string;

  @ApiPropertyOptional({ enum: RelationshipIntention, default: RelationshipIntention.FRIENDSHIP })
  @IsOptional()
  @IsEnum(RelationshipIntention)
  relationshipIntention?: RelationshipIntention;
}

export class LoginDto {
  @ApiProperty({ example: 'ada.okafor@students.uniosun.edu.ng' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'Password123!' })
  @IsString()
  @MinLength(1)
  password: string;
}

export class RefreshTokenDto {
  @ApiProperty()
  @IsString()
  refreshToken: string;
}

export class ChangePasswordDto {
  @ApiProperty()
  @IsString()
  currentPassword: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(100)
  newPassword: string;
}
