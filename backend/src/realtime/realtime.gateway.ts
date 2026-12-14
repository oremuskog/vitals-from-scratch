import { Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { OnGatewayConnection, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import type { EventEnvelope } from '../outbox/outbox-event.entity.js';

/** Pousse les événements vers les écrans connectés (Angular) via Socket.IO. */
@WebSocketGateway({ cors: { origin: process.env.FRONT_ORIGIN ?? 'http://localhost:4200' } })
export class RealtimeGateway implements OnGatewayConnection {
  private readonly logger = new Logger(RealtimeGateway.name);

  @WebSocketServer()
  server: Server;

  handleConnection(client: Socket) {
    this.logger.log(`Écran connecté : ${client.id}`);
  }

  @OnEvent('measurement.recorded')
  onMeasurement(event: EventEnvelope) {
    this.server.emit('measurement.recorded', event);
  }

  @OnEvent('alert.created')
  onAlertCreated(event: EventEnvelope) {
    this.server.emit('alert.created', event);
  }

  @OnEvent('command.updated')
  onCommandUpdated(event: EventEnvelope) {
    this.server.emit('command.updated', event);
  }

  @OnEvent('alert.acknowledged')
  onAlertAcknowledged(event: EventEnvelope) {
    this.server.emit('alert.acknowledged', event);
  }
}