import { Body, Controller, DefaultValuePipe, Get, HttpCode, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { CommandsService } from './commands.service.js';
import { CreateCommandDto } from './dto/create-command.dto.js';
import { MonitorCommand } from './monitor-command.entity.js';

@Controller('monitors/:deviceId/commands')
export class CommandsController {
  constructor(private readonly commands: CommandsService) {}

  @Post()
  @HttpCode(202)
  request(@Param('deviceId') deviceId: string, @Body() dto: CreateCommandDto): Promise<MonitorCommand> {
    return this.commands.request(deviceId, dto);
  }

  @Get()
  list(
    @Param('deviceId') deviceId: string,
    @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit = 50,
  ): Promise<MonitorCommand[]> {
    return this.commands.findForDevice(deviceId, limit);
  }
}
