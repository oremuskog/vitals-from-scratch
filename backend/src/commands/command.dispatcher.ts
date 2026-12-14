import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { MqttConnection } from '../mqtt/mqtt.connection.js';
import { TOPICS } from '../mqtt/topics.js';
import type { EventEnvelope } from '../outbox/outbox-event.entity.js';
import { CommandsService } from './commands.service.js';

interface CommandRequestedData {
  commandId: string;
  deviceId: string;
  type: string;
  params: Record<string, unknown>;
}

/**
 * Consommateur de `command.requested` (via l'outbox) : publie la commande sur MQTT.
 * suppressErrors: false → si la publication échoue, l'erreur remonte à l'outbox,
 * qui ne marque pas l'événement comme publié et réessaiera au tour suivant.
 * Livraison au moins une fois : le moniteur dédoublonne sur `commandId`.
 */
@Injectable()
export class CommandDispatcher {
  constructor(
    private readonly mqtt: MqttConnection,
    private readonly commands: CommandsService,
  ) {}

  @OnEvent('command.requested', { suppressErrors: false })
  async dispatch(event: EventEnvelope<CommandRequestedData>) {
    const { commandId, deviceId, type, params } = event.data;
    await this.mqtt.publish(TOPICS.commands(deviceId), { commandId, type, params, issuedAt: event.occurredAt });
    await this.commands.markSent(commandId);
  }
}