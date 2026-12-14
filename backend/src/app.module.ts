import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { databaseOptions } from './config/database.config.js';
import { HealthController } from './health.controller.js';
import { IngestionModule } from './ingestion/ingestion.module.js';
import { MeasurementsModule } from './measurements/measurements.module.js';
import { MqttModule } from './mqtt/mqtt.module.js';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({ useFactory: () => databaseOptions() }),
    MqttModule,
    MeasurementsModule,
    IngestionModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
