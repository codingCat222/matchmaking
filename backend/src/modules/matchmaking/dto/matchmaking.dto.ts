import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Gender, RelationshipIntention, SwipeAction } from '@prisma/client';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class SwipeDto {
  @ApiProperty()
  @IsString()
  targetUserId: string;

  @ApiProperty({ enum: SwipeAction })
  @IsEnum(SwipeAction)
  action: SwipeAction;
}

export class UpdateMatchPreferencesDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isEnabled?: boolean;

  @ApiPropertyOptional({ enum: RelationshipIntention })
  @IsOptional()
  @IsEnum(RelationshipIntention)
  intention?: RelationshipIntention;

  @ApiPropertyOptional({ enum: Gender, isArray: true })
  @IsOptional()
  @IsArray()
  @IsEnum(Gender, { each: true })
  preferredGenders?: Gender[];

  @ApiPropertyOptional({ minimum: 18, maximum: 60 })
  @IsOptional()
  @IsInt()
  @Min(18)
  @Max(60)
  minAge?: number;

  @ApiPropertyOptional({ minimum: 18, maximum: 60 })
  @IsOptional()
  @IsInt()
  @Min(18)
  @Max(60)
  maxAge?: number;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  preferredLevelIds?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  preferSameDepartment?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  preferSameFaculty?: boolean;
}
