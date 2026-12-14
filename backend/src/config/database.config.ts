import { DataSourceOptions } from 'typeorm';
import { Alert } from '../alerts/alert.entity.js';
import { MonitorCommand } from '../commands/monitor-command.entity.js';
import { RejectedMessage } from '../ingestion/rejected-message.entity.js';
import { Measurement } from '../measurements/measurement.entity.js';
import { OutboxEvent } from '../outbox/outbox-event.entity.js';
import { InitSchema1765263600000 } from '../database/migrations/1765263600000-init-schema.js';
import { MonitorCommands1765531200000 } from '../database/migrations/1765531200000-monitor-commands.js';
import { AddHeartRate1797268936784 } from '../database/migrations/1797268936784-add-heart-rate.js';

/** Une seule source de vérité pour l'application ET la CLI de migrations. */
export function databaseOptions(env: NodeJS.ProcessEnv = process.env): DataSourceOptions {
  return {
    type: 'postgres',
    host: env.DB_HOST ?? 'localhost',
    port: Number(env.DB_PORT ?? 5432),
    username: env.DB_USER ?? 'vitals',
    password: env.DB_PASSWORD ?? 'vitals',
    database: env.DB_NAME ?? 'vitals',
    entities: [Measurement, Alert, OutboxEvent, MonitorCommand, RejectedMessage],
    migrations: [InitSchema1765263600000, MonitorCommands1765531200000, AddHeartRate1797268936784],
    uuidExtension: 'pgcrypto',
    synchronize: false, // jamais en production : le schéma évolue uniquement par migrations versionnées
    migrationsRun: true, // applique les migrations en attente au démarrage
    logging: env.DB_LOGGING === 'true',
  };
}