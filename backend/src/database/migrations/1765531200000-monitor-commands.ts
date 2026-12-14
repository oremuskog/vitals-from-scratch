import { MigrationInterface, QueryRunner } from 'typeorm';

/** Ajoute les commandes envoyées aux moniteurs. */
export class MonitorCommands1765531200000 implements MigrationInterface {
  name = 'MonitorCommands1765531200000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TYPE command_type AS ENUM ('MEASURE_NOW','SET_INTERVAL')`);
    await q.query(`CREATE TYPE command_status AS ENUM ('PENDING','SENT','ACKNOWLEDGED','REJECTED')`);
    await q.query(`
      CREATE TABLE monitor_commands (
        id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        device_id     varchar(64)    NOT NULL,
        type          command_type   NOT NULL,
        params        jsonb          NOT NULL DEFAULT '{}',
        status        command_status NOT NULL DEFAULT 'PENDING',
        requested_by  varchar(100)   NOT NULL,
        created_at    timestamptz    NOT NULL DEFAULT now(),
        sent_at       timestamptz,
        answered_at   timestamptz,
        reason        text
      )`);
    await q.query(`CREATE INDEX idx_monitor_commands_device_time ON monitor_commands (device_id, created_at)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE monitor_commands`);
    await q.query(`DROP TYPE command_status`);
    await q.query(`DROP TYPE command_type`);
  }
}