import { Module } from '@nestjs/common';
import {
  AcademicLevelsController,
  CoursesController,
  DepartmentsController,
  FacultiesController,
  UniversitiesController,
} from './universities.controller';

@Module({
  controllers: [
    UniversitiesController,
    FacultiesController,
    DepartmentsController,
    AcademicLevelsController,
    CoursesController,
  ],
})
export class UniversitiesModule {}
