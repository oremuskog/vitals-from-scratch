import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Query } from '@nestjs/common';
import { IsIn, IsOptional, IsString, Length } from 'class-validator';
import { Alert } from './alert.entity.js';
import { AlertsService } from './alerts.service.js';

class AcknowledgeAlertDto {
  @IsString()
  @Length(1, 100)
  by: string;
}

class ListAlertsQuery {
  @IsOptional()
  @IsIn(['open', 'all'])
  status: 'open' | 'all' = 'open';

  @IsOptional()
  @IsString()
  @Length(1, 64)
  patientId?: string;
}
@Controller('alerts')
export class AlertsController {
  constructor(private readonly alerts: AlertsService) {}

  @Get()
  list(@Query() query: ListAlertsQuery): Promise<Alert[]> {
    return this.alerts.list(query.status ?? 'open', query.patientId);
  }

  @Patch(':id/acknowledge')
  acknowledge(@Param('id', ParseUUIDPipe) id: string, @Body() dto: AcknowledgeAlertDto): Promise<Alert> {
    return this.alerts.acknowledge(id, dto.by);
  }
}