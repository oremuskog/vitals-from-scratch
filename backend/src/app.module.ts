import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { databaseOptions } from './config/database.config.js';
import { HealthController } from './health.controller.js';

@Module({
  imports: [TypeOrmModule.forRootAsync({ useFactory: () => databaseOptions() })],
  controllers: [HealthController],
})
export class AppModule {}
