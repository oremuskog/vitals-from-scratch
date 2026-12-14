import { MigrationInterface, QueryRunner } from "typeorm";

export class AddHeartRate1797268936784 implements MigrationInterface {
    name = 'AddHeartRate1797268936784';

    public async up(q: QueryRunner): Promise<void> {
        await q.query(`ALTER TYPE vital_sign ADD VALUE IF NOT EXISTS 'HEART_RATE'`);
    }

    public async down(q: QueryRunner): Promise<void> {
        await q.query(`DELETE FROM measurements WHERE sign = 'HEART_RATE'`); // les alertes liées partent en cascade
        await q.query(`ALTER TYPE vital_sign RENAME TO vital_sign_old`);
        await q.query(`CREATE TYPE vital_sign AS ENUM ('SPO2', 'TEMPERATURE')`);
        await q.query(`ALTER TABLE measurements ALTER COLUMN sign TYPE vital_sign USING sign::text::vital_sign`);
        await q.query(`ALTER TABLE alerts ALTER COLUMN sign TYPE vital_sign USING sign::text::vital_sign`);
        await q.query(`DROP TYPE vital_sign_old`);
    }

}
