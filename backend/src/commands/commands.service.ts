import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, In } from 'typeorm';
import { InvalidMessageError } from '../mqtt/invalid-message.error.js';
import { addOutboxEvent } from '../outbox/add-outbox-event.js';
import { CommandAckMessage, CreateCommandDto } from './dto/create-command.dto.js';
import { CommandStatus, CommandType, MonitorCommand } from './monitor-command.entity.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class CommandsService {
  private readonly logger = new Logger(CommandsService.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  /**
   * Enregistre la commande ET l'événement `command.requested` dans la même transaction.
   * L'envoi MQTT est fait par l'outbox : si le broker est injoignable, la commande n'est pas perdue,
   * elle part dès qu'il revient.
   */
  async request(deviceId: string, dto: CreateCommandDto): Promise<MonitorCommand> {
    if (dto.type === CommandType.SET_INTERVAL && dto.params?.seconds === undefined) {
      throw new BadRequestException('SET_INTERVAL exige params.seconds');
    }
    return this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(MonitorCommand);
      const command = await repo.save(
        repo.create({ deviceId, type: dto.type, params: { ...dto.params }, requestedBy: dto.requestedBy }),
      );
      await addOutboxEvent(manager, 'command.requested', {
        commandId: command.id,
        deviceId,
        type: command.type,
        params: command.params,
      });
      return command;
    });
  }

  /** Appelé après le PUBACK du broker. Idempotent : ne fait rien si la commande a déjà avancé. */
  async markSent(commandId: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const updated = await this.transition(manager, commandId, [CommandStatus.PENDING], {
        status: CommandStatus.SENT,
        sentAt: new Date(),
      });
      if (updated) await this.addUpdatedEvent(manager, updated);
    });
  }

  /** Réponse du moniteur. Un accusé rejoué (QoS 1 = au moins une fois) ne change rien. */
  async handleAck(deviceId: string, payload: Buffer): Promise<void> {
    const ack = this.parseAck(payload);
    await this.dataSource.transaction(async (manager) => {
      const command = await manager.getRepository(MonitorCommand).findOneBy({ id: ack.commandId });
      if (!command || command.deviceId !== deviceId) {
        throw new InvalidMessageError(`Commande ${ack.commandId} inconnue pour ${deviceId}`);
      }
      const updated = await this.transition(manager, ack.commandId, [CommandStatus.PENDING, CommandStatus.SENT], {
        status: ack.status === 'ACCEPTED' ? CommandStatus.ACKNOWLEDGED : CommandStatus.REJECTED,
        answeredAt: new Date(),
        reason: ack.reason ?? null,
      });
      if (updated) await this.addUpdatedEvent(manager, updated);
      else this.logger.debug(`Accusé en double ignoré pour ${ack.commandId}`);
    });
  }

  findForDevice(deviceId: string, limit = 50): Promise<MonitorCommand[]> {
    return this.dataSource.getRepository(MonitorCommand).find({
      where: { deviceId },
      order: { createdAt: 'DESC' },
      take: Math.min(Math.max(limit, 1), 200),
    });
  }

  /** UPDATE … WHERE status IN (…) : la transition n'a lieu qu'une fois, même en cas de concurrence. */
  private async transition(
    manager: EntityManager,
    id: string,
    from: CommandStatus[],
    changes: Partial<Pick<MonitorCommand, 'status' | 'sentAt' | 'answeredAt' | 'reason'>>,
  ): Promise<MonitorCommand | null> {
    const result = await manager
      .createQueryBuilder()
      .update(MonitorCommand)
      .set(changes)
      .where({ id, status: In(from) })
      .execute();
    return result.affected ? manager.getRepository(MonitorCommand).findOneByOrFail({ id }) : null;
  }

  private addUpdatedEvent(manager: EntityManager, c: MonitorCommand) {
    return addOutboxEvent(manager, 'command.updated', {
      commandId: c.id,
      deviceId: c.deviceId,
      type: c.type,
      status: c.status,
      reason: c.reason,
    });
  }

  private parseAck(payload: Buffer): CommandAckMessage {
    let raw: Partial<CommandAckMessage>;
    try {
      raw = JSON.parse(payload.toString('utf8'));
    } catch {
      throw new InvalidMessageError('JSON invalide');
    }
    if (typeof raw?.commandId !== 'string' || !UUID.test(raw.commandId)) {
      throw new InvalidMessageError('commandId manquant ou invalide');
    }
    if (raw.status !== 'ACCEPTED' && raw.status !== 'REJECTED') {
      throw new InvalidMessageError('status doit valoir ACCEPTED ou REJECTED');
    }
    return { commandId: raw.commandId, status: raw.status, reason: typeof raw.reason === 'string' ? raw.reason.slice(0, 500) : undefined };
  }
}