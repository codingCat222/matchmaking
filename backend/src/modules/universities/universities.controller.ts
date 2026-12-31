import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Public, Roles } from '../../common/decorators';
import { PrismaService } from '../../database/prisma.service';

@ApiTags('Academic Hierarchy')
@Controller('universities')
export class UniversitiesController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'List universities with faculties and academic levels' })
  findAll() {
    return this.prisma.university.findMany({
      where: { isActive: true },
      include: {
        academicLevels: { orderBy: { levelNumber: 'asc' } },
        faculties: {
          orderBy: { name: 'asc' },
          include: { departments: { orderBy: { name: 'asc' } } },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  @Public()
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.prisma.university.findUnique({
      where: { id },
      include: {
        academicLevels: { orderBy: { levelNumber: 'asc' } },
        faculties: {
          include: { departments: true },
        },
      },
    });
  }

  @ApiBearerAuth()
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @Post()
  create(
    @Body()
    body: {
      name: string;
      shortName: string;
      emailDomain: string;
      city?: string;
      state?: string;
    },
  ) {
    return this.prisma.university.create({ data: body });
  }
}

@ApiTags('Academic Hierarchy')
@Controller('faculties')
export class FacultiesController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  findAll(@Query('universityId') universityId?: string) {
    return this.prisma.faculty.findMany({
      where: universityId ? { universityId } : undefined,
      include: { departments: { orderBy: { name: 'asc' } } },
      orderBy: { name: 'asc' },
    });
  }
}

@ApiTags('Academic Hierarchy')
@Controller('departments')
export class DepartmentsController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  findAll(@Query('universityId') universityId?: string, @Query('facultyId') facultyId?: string) {
    return this.prisma.department.findMany({
      where: {
        ...(universityId ? { universityId } : {}),
        ...(facultyId ? { facultyId } : {}),
      },
      include: { faculty: true },
      orderBy: { name: 'asc' },
    });
  }
}

@ApiTags('Academic Hierarchy')
@Controller('academic-levels')
export class AcademicLevelsController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  findAll(@Query('universityId') universityId?: string) {
    return this.prisma.academicLevel.findMany({
      where: universityId ? { universityId } : undefined,
      orderBy: { levelNumber: 'asc' },
    });
  }
}

@ApiTags('Academic Hierarchy')
@Controller('courses')
export class CoursesController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  findAll(
    @Query('departmentId') departmentId?: string,
    @Query('academicLevelId') academicLevelId?: string,
    @Query('q') q?: string,
  ) {
    return this.prisma.course.findMany({
      where: {
        ...(departmentId ? { departmentId } : {}),
        ...(academicLevelId ? { academicLevelId } : {}),
        ...(q
          ? {
              OR: [
                { code: { contains: q, mode: 'insensitive' } },
                { title: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: { department: true, academicLevel: true },
      orderBy: { code: 'asc' },
    });
  }
}
