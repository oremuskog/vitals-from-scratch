/**
 * Tests de bout en bout du flux MQTT, avec un VRAI broker (Aedes, en mémoire, démarré par le test)
 * et un VRAI PostgreSQL (base dédiée vitals_test, vidée avant le lancement).
 */
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Aedes } from 'aedes';
import mqtt, { MqttClient } from 'mqtt';
import { createServer, Server as NetServer } from 'node:net';
import { AddressInfo } from 'node:net';
import pg from 'pg';
import request from 'supertest';
import { io, Socket } from 'socket.io-client';

const env = {
  DB_HOST: process.env.TEST_DB_HOST ?? 'localhost',
  DB_PORT: process.env.TEST_DB_PORT ?? '5432',
  DB_USER: process.env.TEST_DB_USER ?? 'vitals',
  DB_PASSWORD: process.env.TEST_DB_PASSWORD ?? 'vitals',
  DB_NAME: process.env.TEST_DB_NAME ?? 'vitals_test',
  OUTBOX_INTERVAL_MS: '100',
  FRONT_ORIGIN: 'http://localhost:4200',
  MQTT_ENABLED: 'true',
  MQTT_CLIENT_ID: 'vitals-api-e2e',
};
Object.assign(process.env, env);

const db = () =>
  new pg.Client({ host: env.DB_HOST, port: Number(env.DB_PORT), user: env.DB_USER, password: env.DB_PASSWORD, database: env.DB_NAME });

async function query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  const client = db();
  await client.connect();
  try {
    return (await client.query(sql, params)).rows as T[];
  } finally {
    await client.end();
  }
}

async function waitFor<T>(probe: () => Promise<T | undefined | false>, timeoutMs = 8000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await probe();
    if (value) return value;
    if (Date.now() > deadline) throw new Error('Condition non atteinte à temps');
    await new Promise((r) => setTimeout(r, 100));
  }
}

const countByKey = async (key: string) =>
  Number((await query<{ n: string }>('SELECT count(*) AS n FROM measurements WHERE idempotency_key = $1', [key]))[0].n);

const vitals = (measurementId: string, overrides: Record<string, unknown> = {}) =>
  JSON.stringify({ measurementId, patientId: 'PAT-MQTT', sign: 'SPO2', value: 97, measuredAt: new Date().toISOString(), ...overrides });

describe('Flux MQTT (e2e)', () => {
  let broker: Aedes;
  let brokerServer: NetServer;
  let app: INestApplication;
  let socket: Socket;
  let device: MqttClient;
  // Imports dynamiques : process.env doit être prêt avant le chargement des modules.
  let MqttConnectionClass: typeof import('../src/mqtt/mqtt.connection.js').MqttConnection;
  let MeasurementsServiceClass: typeof import('../src/measurements/measurements.service.js').MeasurementsService;

  beforeAll(async () => {
    broker = await Aedes.createBroker();
    brokerServer = createServer(broker.handle);
    await new Promise<void>((resolve) => brokerServer.listen(0, resolve));
    process.env.MQTT_URL = `mqtt://localhost:${(brokerServer.address() as AddressInfo).port}`;

    await query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    const { AppModule } = await import('../src/app.module.js');
    const { configureApp } = await import('../src/bootstrap.js');
    ({ MqttConnection: MqttConnectionClass } = await import('../src/mqtt/mqtt.connection.js'));
    ({ MeasurementsService: MeasurementsServiceClass } = await import('../src/measurements/measurements.service.js'));

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.listen(0);
    const baseUrl = (await app.getUrl()).replace('[::1]', 'localhost');

    socket = io(baseUrl, { transports: ['websocket'] });
    await new Promise<void>((resolve) => socket.on('connect', () => resolve()));
    await waitFor(async () => app.get(MqttConnectionClass).connected);

    device = await mqtt.connectAsync(process.env.MQTT_URL, { clientId: 'MON-T1' });
  });

  afterAll(async () => {
    socket?.close();
    await device?.endAsync();
    await app?.close();
    await new Promise<void>((resolve) => broker.close(() => resolve()));
    brokerServer?.close();
  });

  it('stocke une mesure reçue par MQTT et la diffuse en temps réel', async () => {
    const received = new Promise<{ data: Record<string, unknown> }>((resolve) =>
      socket.on('measurement.recorded', (e) => e.data.patientId === 'PAT-MQTT' && resolve(e)),
    );
    await device.publishAsync('monitors/MON-T1/vitals', vitals('T1-1'), { qos: 1 });

    const event = await received;
    expect(event.data).toMatchObject({ deviceId: 'MON-T1', sign: 'SPO2', value: 97 });
    expect(await countByKey('T1-1')).toBe(1);
  });

  it('un message relivré (même measurementId) ne crée pas de doublon', async () => {
    await device.publishAsync('monitors/MON-T1/vitals', vitals('T1-DUP'), { qos: 1 });
    await device.publishAsync('monitors/MON-T1/vitals', vitals('T1-DUP'), { qos: 1 });
    await device.publishAsync('monitors/MON-T1/vitals', vitals('T1-AFTER-DUP'), { qos: 1 });

    await waitFor(async () => (await countByKey('T1-AFTER-DUP')) === 1);
    expect(await countByKey('T1-DUP')).toBe(1);
  });

  it("archive un message invalide sans bloquer les suivants", async () => {
    await device.publishAsync('monitors/MON-T1/vitals', '{pas du json', { qos: 1 });
    await device.publishAsync('monitors/MON-T1/vitals', vitals('T1-BAD-VALUE', { value: 150 }), { qos: 1 });
    await device.publishAsync('monitors/MON-T1/vitals', vitals('T1-AFTER-BAD'), { qos: 1 });

    await waitFor(async () => (await countByKey('T1-AFTER-BAD')) === 1);
    const rejected = await query<{ reason: string }>('SELECT reason FROM rejected_messages ORDER BY received_at');
    expect(rejected).toHaveLength(2);
    expect(rejected[0].reason).toContain('JSON invalide');
    expect(rejected[1].reason).toContain('Valeur impossible');
  });

  it("aucune perte quand l'API est déconnectée : le broker garde les messages (session persistante)", async () => {
    const connection = app.get(MqttConnectionClass);
    await connection.disconnect();

    for (let i = 1; i <= 5; i++) {
      await device.publishAsync('monitors/MON-T1/vitals', vitals(`T1-OFFLINE-${i}`), { qos: 1 });
    }
    connection.connect();

    await waitFor(async () => {
      const rows = await query<{ n: string }>("SELECT count(*) AS n FROM measurements WHERE idempotency_key LIKE 'T1-OFFLINE-%'");
      return Number(rows[0].n) === 5;
    });
  });

  it("réessaie après une panne passagère de la base, sans acquitter entre-temps", async () => {
    const service = app.get(MeasurementsServiceClass);
    const spy = vi.spyOn(service, 'ingest').mockRejectedValueOnce(new Error('connection terminated unexpectedly'));

    await device.publishAsync('monitors/MON-T1/vitals', vitals('T1-RETRY'), { qos: 1 });

    await waitFor(async () => (await countByKey('T1-RETRY')) === 1);
    expect(spy).toHaveBeenCalledTimes(2);
    spy.mockRestore();
  });

  it('crée une alerte critique, puis l\'acquitte une seule fois', async () => {
    const created = new Promise<{ data: { alertId: string; severity: string } }>((resolve) =>
      socket.on('alert.created', (e) => e.data.patientId === 'PAT-ALERT' && resolve(e)),
    );
    await device.publishAsync('monitors/MON-T1/vitals', vitals('T1-ALERT', { patientId: 'PAT-ALERT', value: 85 }), { qos: 1 });

    const alert = await created;
    expect(alert.data.severity).toBe('CRITICAL');

    const open = await request(app.getHttpServer()).get('/alerts?status=open').expect(200);
    expect(open.body.map((a: { id: string }) => a.id)).toContain(alert.data.alertId);

    const acknowledged = new Promise((resolve) => socket.on('alert.acknowledged', resolve));
    const first = await request(app.getHttpServer())
      .patch(`/alerts/${alert.data.alertId}/acknowledge`)
      .send({ by: 'Inf. Afi K.' })
      .expect(200);
    const second = await request(app.getHttpServer())
      .patch(`/alerts/${alert.data.alertId}/acknowledge`)
      .send({ by: 'Autre personne' })
      .expect(200);
    expect(second.body.acknowledgedBy).toBe('Inf. Afi K.'); // le deuxième acquittement ne change rien
    expect(second.body.acknowledgedAt).toBe(first.body.acknowledgedAt);
    await acknowledged;
  });

  it('stocke la fréquence cardiaque et alerte en cas de tachycardie', async () => {
    const created = new Promise<{ data: { severity: string; sign: string } }>((resolve) =>
      socket.on('alert.created', (e) => e.data.patientId === 'PAT-HR' && resolve(e)),
    );
    await device.publishAsync('monitors/MON-T1/vitals', vitals('T1-HR', { patientId: 'PAT-HR', sign: 'HEART_RATE', value: 150 }), { qos: 1 });

    const alert = await created;
    expect(alert.data).toMatchObject({ sign: 'HEART_RATE', severity: 'CRITICAL' });
    expect(await countByKey('T1-HR')).toBe(1);
  });

  it('envoie une commande au moniteur et suit son accusé', async () => {
    await device.subscribeAsync('monitors/MON-T1/commands', { qos: 1 });
    const commandReceived = new Promise<{ commandId: string; type: string; params: { seconds: number } }>((resolve) =>
      device.once('message', (_topic, payload) => resolve(JSON.parse(payload.toString()))),
    );
    const acknowledged = new Promise<{ data: { status: string } }>((resolve) =>
      socket.on('command.updated', (e) => e.data.status === 'ACKNOWLEDGED' && resolve(e)),
    );

    const res = await request(app.getHttpServer())
      .post('/monitors/MON-T1/commands')
      .send({ type: 'SET_INTERVAL', params: { seconds: 5 }, requestedBy: 'Poste infirmier' })
      .expect(202);
    expect(res.body.status).toBe('PENDING');

    const command = await commandReceived;
    expect(command).toMatchObject({ commandId: res.body.id, type: 'SET_INTERVAL', params: { seconds: 5 } });

    const ack = JSON.stringify({ commandId: command.commandId, status: 'ACCEPTED' });
    await device.publishAsync('monitors/MON-T1/commands/ack', ack, { qos: 1 });
    await device.publishAsync('monitors/MON-T1/commands/ack', ack, { qos: 1 }); // accusé rejoué : sans effet

    await acknowledged;
    const history = await request(app.getHttpServer()).get('/monitors/MON-T1/commands').expect(200);
    expect(history.body[0]).toMatchObject({ id: command.commandId, status: 'ACKNOWLEDGED' });
    expect(history.body[0].sentAt).not.toBeNull();
  });

  it('refuse SET_INTERVAL sans durée', async () => {
    await request(app.getHttpServer())
      .post('/monitors/MON-T1/commands')
      .send({ type: 'SET_INTERVAL', requestedBy: 'Poste infirmier' })
      .expect(400);
  });

  it('expose l\'état du broker dans le health check', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.body.broker).toBe('up');
  });
});
