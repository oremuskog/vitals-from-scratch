import { Module } from '@nestjs/common';
import { MeasurementsService } from './measurements.service.js';

@Module({
  providers: [MeasurementsService],
  exports: [MeasurementsService],
})
export class MeasurementsModule {}