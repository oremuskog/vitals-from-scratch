import { MigrationInterface, QueryRunner } from 'typeorm';

/** Migration versionnée ET réversible (méthode down). */
export class InitSchema1765263600000 implements MigrationInterface {
  name = 'InitSchema1765263600000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TYPE vital_sign AS ENUM ('SPO2','TEMPERATURE')`);
    await q.query(`CREATE TYPE alert_severity AS ENUM ('WARNING','CRITICAL')`);

    await q.query(`
      CREATE TABLE measurements (
        id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        patient_id      varchar(64)  NOT NULL,
        device_id       varchar(64)  NOT NULL,
        sign            vital_sign   NOT NULL,
        value           numeric(6,2) NOT NULL,
        measured_at     timestamptz  NOT NULL,
        received_at     timestamptz  NOT NULL DEFAULT now(),
        idempotency_key varchar(128) NOT NULL,
        CONSTRAINT uq_measurements_idempotency UNIQUE (idempotency_key)
      )`);
    await q.query(`CREATE INDEX idx_measurements_patient_time ON measurements (patient_id, measured_at)`);

    await q.query(`
      CREATE TABLE alerts (
        id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        measurement_id  uuid NOT NULL REFERENCES measurements(id) ON DELETE CASCADE,
        patient_id      varchar(64)    NOT NULL,
        sign            vital_sign     NOT NULL,
        value           numeric(6,2)   NOT NULL,
        severity        alert_severity NOT NULL,
        message         varchar(255)   NOT NULL,
        created_at      timestamptz    NOT NULL DEFAULT clock_timestamp(),
        acknowledged_at timestamptz,
        acknowledged_by varchar(100),
        CONSTRAINT uq_alerts_measurement UNIQUE (measurement_id),
        CONSTRAINT ck_alerts_ack_consistent CHECK ((acknowledged_at IS NULL) = (acknowledged_by IS NULL))
      )`);
    await q.query(`CREATE INDEX idx_alerts_open ON alerts (created_at) WHERE acknowledged_at IS NULL`);

    await q.query(`
      CREATE TABLE outbox_events (
        id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        type         varchar(100) NOT NULL,
        version      int          NOT NULL DEFAULT 1,
        payload      jsonb        NOT NULL,
        occurred_at  timestamptz  NOT NULL DEFAULT clock_timestamp(),
        published_at timestamptz,
        attempts     int          NOT NULL DEFAULT 0
      )`);
    await q.query(`CREATE INDEX idx_outbox_unpublished ON outbox_events (occurred_at) WHERE published_at IS NULL`);

    await q.query(`
      CREATE TABLE rejected_messages (
        id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        topic        varchar(255) NOT NULL,
        payload      text         NOT NULL,
        reason       text         NOT NULL,
        received_at  timestamptz  NOT NULL DEFAULT now()
      )`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE rejected_messages`);
    await q.query(`DROP TABLE outbox_events`);
    await q.query(`DROP TABLE alerts`);
    await q.query(`DROP TABLE measurements`);
    await q.query(`DROP TYPE alert_severity`);
    await q.query(`DROP TYPE vital_sign`);
  }
}