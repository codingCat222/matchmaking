import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  async onModuleInit() {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        await this.$connect();
        return;
      } catch (err) {
        this.logger.warn(
          `Database connection attempt ${attempt}/3 failed: ${(err as Error).message}`,
        );
        if (attempt < 3) {
          await new Promise((r) => setTimeout(r, 1500));
        }
      }
    }
    this.logger.error(
      'Could not connect to database on startup — Prisma will retry automatically on incoming requests.',
    );
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
