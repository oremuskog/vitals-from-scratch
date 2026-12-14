import { Module } from '@nestjs/common';
import { CommandDispatcher } from './command.dispatcher.js';
import { CommandsController } from './commands.controller.js';
import { CommandsService } from './commands.service.js';

@Module({
  controllers: [CommandsController],
  providers: [CommandsService, CommandDispatcher],
  exports: [CommandsService],
})
export class CommandsModule {}