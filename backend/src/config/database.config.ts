import { DataSourceOptions } from 'typeorm';

/** Une seule source de vérité pour l'application ET la CLI de migrations. */
export function databaseOptions(env: NodeJS.ProcessEnv = process.env): DataSourceOptions {
  return {
    type: 'postgres',
    host: env.DB_HOST ?? 'localhost',
    port: Number(env.DB_PORT ?? 5432),
    username: env.DB_USER ?? 'vitals',
    password: env.DB_PASSWORD ?? 'vitals',
    database: env.DB_NAME ?? 'vitals',
    entities: [],
    migrations: [],
    uuidExtension: 'pgcrypto',
    synchronize: false, // jamais en production : le schéma évolue uniquement par migrations versionnées
    migrationsRun: true, // applique les migrations en attente au démarrage
    logging: env.DB_LOGGING === 'true',
  };
}