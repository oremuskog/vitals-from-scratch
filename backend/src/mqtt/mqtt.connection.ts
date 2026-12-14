import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import mqtt, { IPublishPacket, MqttClient } from 'mqtt';
import { TOPICS } from './topics.js';

export type MessageHandler = (topic: string, payload: Buffer) => Promise<void>;

/**
 * Connexion unique au broker MQTT, partagée par l'ingestion et l'envoi de commandes.
 *
 * Garanties « zéro perte » côté réception :
 *  - clientId fixe + `clean: false` : le broker garde une session persistante. Les messages QoS 1
 *    publiés pendant que l'API est arrêtée sont conservés et livrés à la reconnexion.
 *  - `handleMessage` est surchargé : mqtt.js n'envoie le PUBACK qu'après l'appel de `callback`.
 *    On ne l'appelle qu'une fois la mesure COMMITÉE dans PostgreSQL. Si l'API plante avant,
 *    le broker n'a pas reçu d'accusé et relivre le message.
 *  - mqtt.js traite les messages entrants un par un (le suivant attend le callback) : contre-pression naturelle.
 */
@Injectable()
export class MqttConnection implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(MqttConnection.name);
  private client?: MqttClient;
  private handler?: MessageHandler;

  get enabled(): boolean {
    return process.env.MQTT_ENABLED !== 'false';
  }

  get connected(): boolean {
    return this.client?.connected ?? false;
  }

  /** À appeler AVANT la connexion (onModuleInit) : les messages en attente arrivent dès le CONNACK. */
  setMessageHandler(handler: MessageHandler) {
    this.handler = handler;
  }

  onApplicationBootstrap() {
    if (this.enabled) this.connect();
  }

  async onApplicationShutdown() {
    await this.disconnect();
  }

  connect() {
    const url = process.env.MQTT_URL ?? 'mqtt://localhost:1883';
    const client = mqtt.connect(url, {
      clientId: process.env.MQTT_CLIENT_ID ?? 'vitals-api',
      clean: false,
      protocolVersion: 4,
      reconnectPeriod: 2000,
      connectTimeout: 5000,
    });

    client.handleMessage = (packet: IPublishPacket, callback) => {
      if (!this.handler) return callback(new Error('Aucun gestionnaire de messages enregistré'));
      const payload = Buffer.isBuffer(packet.payload) ? packet.payload : Buffer.from(packet.payload);
      this.handler(packet.topic, payload).then(
        () => callback(),
        (err: Error) => callback(err), // pas de PUBACK : le broker relivrera le message
      );
    };

    client.on('connect', (connack) => {
      this.logger.log(`Connecté au broker ${url} (session existante : ${connack.sessionPresent})`);
      if (!connack.sessionPresent) {
        client.subscribe([TOPICS.vitalsSubscription, TOPICS.commandAckSubscription], { qos: 1 }, (err) => {
          if (err) this.logger.error(`Abonnement impossible : ${err.message}`);
        });
      }
    });
    client.on('reconnect', () => this.logger.warn('Broker injoignable, nouvelle tentative…'));
    client.on('error', (err) => this.logger.error(`MQTT : ${err.message}`));
    this.client = client;
  }

  async disconnect() {
    const client = this.client;
    this.client = undefined;
    if (client) await client.endAsync();
  }

  /**
   * Publie en QoS 1 et attend le PUBACK du broker.
   * Échoue tout de suite si le broker est injoignable : l'appelant (l'outbox) réessaiera plus tard,
   * plutôt que de laisser mqtt.js empiler la commande en mémoire.
   */
  async publish(topic: string, payload: unknown, timeoutMs = 3000): Promise<void> {
    const client = this.client;
    if (!client?.connected) throw new Error('Broker MQTT non connecté');
    const body = JSON.stringify(payload);
    await Promise.race([
      client.publishAsync(topic, body, { qos: 1 }),
      new Promise((_, reject) => setTimeout(() => reject(new Error(`Pas de PUBACK après ${timeoutMs} ms`)), timeoutMs)),
    ]);
  }
}