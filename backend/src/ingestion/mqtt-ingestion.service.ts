import { BadRequestException, Injectable, Logger, OnApplicationShutdown, OnModuleInit } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, QueryFailedError } from 'typeorm';
import { CommandsService } from '../commands/commands.service.js';
import { MeasurementsService } from '../measurements/measurements.service.js';
import { InvalidMessageError } from '../mqtt/invalid-message.error.js';
import { MqttConnection } from '../mqtt/mqtt.connection.js';
import { parseTopic } from '../mqtt/topics.js';
import { parseVitalsMessage } from '../mqtt/vitals-message.js';
import { RejectedMessage } from './rejected-message.entity.js';

/**
 * Point d'entrée des messages MQTT. Deux familles d'erreurs, deux traitements :
 *  - message invalide (définitif) : on l'archive dans `rejected_messages` puis on l'acquitte ;
 *  - panne passagère (PostgreSQL indisponible…) : on réessaie avec un délai croissant SANS acquitter.
 *    Si l'API s'arrête entre-temps, le message n'a pas été acquitté : le broker le relivrera.
 */
@Injectable()
export class MqttIngestionService implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(MqttIngestionService.name);
  private shuttingDown = false;

  constructor(
    private readonly mqtt: MqttConnection,
    private readonly measurements: MeasurementsService,
    private readonly commands: CommandsService,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  onModuleInit() {
    this.mqtt.setMessageHandler((topic, payload) => this.handle(topic, payload));
  }

  onApplicationShutdown() {
    this.shuttingDown = true;
  }

  async handle(topic: string, payload: Buffer): Promise<void> {
    for (let attempt = 1; ; attempt++) {
      try {
        await this.route(topic, payload);
        return;
      } catch (err) {
        if (isPermanent(err)) {
          await this.reject(topic, payload, (err as Error).message);
          return;
        }
        if (this.shuttingDown) throw err; // pas d'accusé : le message sera relivré au prochain démarrage
        const delay = Math.min(200 * 2 ** (attempt - 1), 5000);
        this.logger.warn(`Échec temporaire sur ${topic} (essai ${attempt}) : ${(err as Error).message}. Nouvel essai dans ${delay} ms`);
        await sleep(delay);
      }
    }
  }

  private async route(topic: string, payload: Buffer) {
    const parsed = parseTopic(topic);
    switch (parsed.kind) {
      case 'vitals':
        await this.measurements.ingest(parseVitalsMessage(parsed.deviceId, payload));
        return;
      case 'commandAck':
        await this.commands.handleAck(parsed.deviceId, payload);
        return;
      default:
        throw new InvalidMessageError(`Topic non géré : ${topic}`);
    }
  }

  /** Si même l'archivage échoue (base hors service), l'erreur remonte : pas d'accusé, donc pas de perte. */
  private async reject(topic: string, payload: Buffer, reason: string) {
    this.logger.warn(`Message rejeté sur ${topic} : ${reason}`);
    const repo = this.dataSource.getRepository(RejectedMessage);
    await repo.save(repo.create({ topic, payload: payload.toString('utf8').slice(0, 10_000), reason }));
  }
}

/**
 * Erreurs qu'aucun nouvel essai ne corrigera. Côté PostgreSQL : classes SQLSTATE 22 (donnée invalide)
 * et 23 (contrainte violée). Une coupure réseau ou un timeout, eux, sont passagers.
 */
function isPermanent(err: unknown): boolean {
  if (err instanceof InvalidMessageError || err instanceof BadRequestException) return true;
  const code = err instanceof QueryFailedError ? (err.driverError as { code?: string })?.code : undefined;
  return typeof code === 'string' && /^2[23]/.test(code);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));