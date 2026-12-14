import { Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AlertsModule } from './alerts/alerts.module.js';
import { CommandsModule } from './commands/commands.module.js';
import { databaseOptions } from './config/database.config.js';
import { HealthController } from './health.controller.js';
import { IngestionModule } from './ingestion/ingestion.module.js';
import { MeasurementsModule } from './measurements/measurements.module.js';
import { MqttModule } from './mqtt/mqtt.module.js';
import { OutboxModule } from './outbox/outbox.module.js';
import { RealtimeModule } from './realtime/realtime.module.js';

@Module({
  imports: [
    EventEmitterModule.forRoot(),
    TypeOrmModule.forRootAsync({ useFactory: () => databaseOptions() }),
    OutboxModule,
    MqttModule,
    MeasurementsModule,
    AlertsModule,
    CommandsModule,
    IngestionModule,
    RealtimeModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}