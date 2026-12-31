import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Gender, RelationshipIntention } from '@prisma/client';
import { CurrentUser } from '../../common/decorators';
import { DiscoveryService } from './discovery.service';

@ApiTags('Discovery')
@ApiBearerAuth()
@Controller('discovery')
export class DiscoveryController {
  constructor(private readonly discoveryService: DiscoveryService) {}

  @Get('students')
  @ApiOperation({
    summary: 'Discover students across all academic levels, departments, and faculties',
  })
  discover(
    @CurrentUser('sub') userId: string,
    @Query('q') q?: string,
    @Query('facultyId') facultyId?: string,
    @Query('departmentId') departmentId?: string,
    @Query('academicLevelId') academicLevelId?: string,
    @Query('levelNumber') levelNumber?: string,
    @Query('gender') gender?: Gender,
    @Query('intention') intention?: RelationshipIntention,
    @Query('interest') interest?: string,
    @Query('skill') skill?: string,
    @Query('minAge') minAge?: string,
    @Query('maxAge') maxAge?: string,
    @Query('onlineOnly') onlineOnly?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.discoveryService.discoverStudents(userId, {
      q,
      facultyId,
      departmentId,
      academicLevelId,
      levelNumber: levelNumber ? Number(levelNumber) : undefined,
      gender,
      intention,
      interest,
      skill,
      minAge: minAge ? Number(minAge) : undefined,
      maxAge: maxAge ? Number(maxAge) : undefined,
      onlineOnly: onlineOnly === 'true',
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
    });
  }
}
