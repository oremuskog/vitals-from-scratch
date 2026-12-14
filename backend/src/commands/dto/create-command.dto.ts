import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Length, Max, Min, ValidateIf, ValidateNested } from 'class-validator';
import { CommandType } from '../monitor-command.entity.js';

export class CommandParamsDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(60)
  seconds?: number;
}

export class CreateCommandDto {
  @IsEnum(CommandType)
  type: CommandType;

  @ValidateIf((o: CreateCommandDto) => o.type === CommandType.SET_INTERVAL || o.params !== undefined)
  @ValidateNested()
  @Type(() => CommandParamsDto)
  params?: CommandParamsDto;

  @IsString()
  @Length(1, 100)
  requestedBy: string;
}

/** Réponse publiée par le moniteur sur `monitors/{deviceId}/commands/ack`. */
export interface CommandAckMessage {
  commandId: string;
  status: 'ACCEPTED' | 'REJECTED';
  reason?: string;
}
