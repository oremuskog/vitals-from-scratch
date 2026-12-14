// Utilisé par la CLI TypeORM : npm run migration:run / migration:revert
import '../load-env.js';
import { DataSource } from 'typeorm';
import { databaseOptions } from '../config/database.config.js';

export default new DataSource({ ...databaseOptions(), migrationsRun: false });