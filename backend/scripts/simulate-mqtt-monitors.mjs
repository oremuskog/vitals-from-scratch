#!/usr/bin/env node
/**
 * Simulateur de moniteurs MQTT (SpO2 + température).
 *
 *   node scripts/simulate-mqtt-monitors.mjs                → 3 moniteurs, une mesure de chaque constante toutes les 2 s
 *   node scripts/simulate-mqtt-monitors.mjs --offline 10   → MON-01 perd le réseau 10 s : mqtt.js garde ses messages
 *                                                            QoS 1 en file et les renvoie à la reconnexion
 *   node scripts/simulate-mqtt-monitors.mjs --duplicates   → renvoie de temps en temps une mesure déjà publiée
 *   node scripts/simulate-mqtt-monitors.mjs --garbage      → publie de temps en temps un message invalide
 *
 * Variables : MQTT_URL (défaut mqtt://localhost:1883), MONITORS (défaut 3), INTERVAL_S (défaut 2)
 *
 * Chaque moniteur écoute monitors/{id}/commands et répond sur monitors/{id}/commands/ack :
 *   MEASURE_NOW               → publie une mesure tout de suite
 *   SET_INTERVAL {seconds}    → change sa période d'envoi
 * Il dédoublonne les commandes sur commandId (livraison « au moins une fois »).
 */
import { randomBytes } from 'node:crypto';
import mqtt from 'mqtt';

const URL = process.env.MQTT_URL ?? 'mqtt://localhost:1883';
const MONITORS = Number(process.env.MONITORS ?? 3);
const DEFAULT_INTERVAL_S = Number(process.env.INTERVAL_S ?? 2);
const arg = (name) => process.argv.includes(name);
const offlineIndex = process.argv.indexOf('--offline');
const OFFLINE_SECONDS = offlineIndex > -1 ? Number(process.argv[offlineIndex + 1] ?? 10) : 0;

const NORMAL = { SPO2: [97, 1.2], TEMPERATURE: [36.9, 0.3], HEART_RATE: [75, 10] };
const ABNORMAL = { SPO2: [86, 89, 92], TEMPERATURE: [39.8, 40.5, 34.6], HEART_RATE: [35, 45, 135] };
const ABNORMAL_RATE = 0.01;

const gaussian = () => Math.sqrt(-2 * Math.log(Math.random() || 1e-9)) * Math.cos(2 * Math.PI * Math.random());
const round = (v, d) => Math.round(v * 10 ** d) / 10 ** d;

function startMonitor(index) {
  const deviceId = `MON-${String(index + 1).padStart(2, '0')}`;
  const patientId = `PAT-${String(index + 1).padStart(4, '0')}`;
  const bootId = randomBytes(3).toString('hex'); // change à chaque démarrage : seq seul ne suffit pas comme clé
  let seq = 0;
  let intervalS = DEFAULT_INTERVAL_S;
  let timer;
  let lastPayload;
  const seenCommands = new Set();

  const client = mqtt.connect(URL, { clientId: deviceId, clean: false, reconnectPeriod: 1000 });

  const measure = (sign) => {
    const [mean, sd] = NORMAL[sign];
    const raw = Math.random() < ABNORMAL_RATE
      ? ABNORMAL[sign][Math.floor(Math.random() * ABNORMAL[sign].length)]
      : mean + gaussian() * sd;
    return {
      measurementId: `${deviceId}-${bootId}-${String(++seq).padStart(6, '0')}`,
      patientId,
      sign,
      // value: sign === 'SPO2' ? Math.min(100, Math.round(raw)) : round(raw, 1),
      // measuredAt: new Date().toISOString(),
      value: sign === 'TEMPERATURE' ? round(raw, 1) : Math.min(sign === 'SPO2' ?
      100 : 250, Math.round(raw)),
    };
  };

  const publish = (payload) => {
    lastPayload = payload;
    // QoS 1 : si la connexion est coupée, mqtt.js garde le message et le renvoie à la reconnexion.
    client.publish(`monitors/${deviceId}/vitals`, JSON.stringify(payload), { qos: 1 }, (err) => {
      if (err) console.error(`${deviceId} : échec de publication ${payload.measurementId} : ${err.message}`);
    });
    if (payload.sign === 'SPO2' && payload.value < 90) console.log(`⚠  ${deviceId} SpO2 basse : ${payload.value} %`);
    if (payload.sign === 'TEMPERATURE' && (payload.value >= 39 || payload.value < 35)) console.log(`⚠  ${deviceId} température : ${payload.value} °C`);
  };

  const tick = () => {
    publish(measure('SPO2'));
    publish(measure('TEMPERATURE'));
    publish(measure('HEART_RATE'));
    if (arg('--duplicates') && lastPayload && Math.random() < 0.1) {
      client.publish(`monitors/${deviceId}/vitals`, JSON.stringify(lastPayload), { qos: 1 });
      console.log(`↻ ${deviceId} renvoie ${lastPayload.measurementId} (doublon volontaire)`);
    }
    if (arg('--garbage') && Math.random() < 0.05) {
      client.publish(`monitors/${deviceId}/vitals`, '{"sign": "SPO2", "value": ', { qos: 1 });
      console.log(`✗ ${deviceId} publie un message invalide (volontaire)`);
    }
  };

  const schedule = () => {
    clearInterval(timer);
    timer = setInterval(tick, intervalS * 1000);
  };

  const ack = (commandId, status, reason) =>
    client.publish(`monitors/${deviceId}/commands/ack`, JSON.stringify({ commandId, status, reason }), { qos: 1 });

  client.on('connect', (connack) => {
    console.log(`✓ ${deviceId} connecté (session existante : ${connack.sessionPresent})`);
    if (!connack.sessionPresent) client.subscribe(`monitors/${deviceId}/commands`, { qos: 1 });
  });
  client.on('offline', () => console.log(`… ${deviceId} hors-ligne`));
  client.on('error', (err) => console.error(`${deviceId} : ${err.message}`));

  client.on('message', (_topic, buffer) => {
    let command;
    try {
      command = JSON.parse(buffer.toString());
    } catch {
      return;
    }
    if (seenCommands.has(command.commandId)) return ack(command.commandId, 'ACCEPTED'); // déjà traitée
    seenCommands.add(command.commandId);

    switch (command.type) {
      case 'MEASURE_NOW':
        tick();
        console.log(`▶ ${deviceId} : mesure immédiate`);
        return ack(command.commandId, 'ACCEPTED');
      case 'SET_INTERVAL': {
        const seconds = Number(command.params?.seconds);
        if (!Number.isInteger(seconds) || seconds < 1 || seconds > 60) {
          return ack(command.commandId, 'REJECTED', 'seconds doit être un entier entre 1 et 60');
        }
        intervalS = seconds;
        schedule();
        console.log(`▶ ${deviceId} : nouvelle période ${seconds} s`);
        return ack(command.commandId, 'ACCEPTED');
      }
      default:
        return ack(command.commandId, 'REJECTED', `Commande inconnue : ${command.type}`);
    }
  });

  schedule();

  if (index === 0 && OFFLINE_SECONDS) {
    setTimeout(() => {
      console.log(`✂ ${deviceId} coupe le réseau pendant ${OFFLINE_SECONDS} s (les mesures continuent, en file)`);
      client.stream.destroy(); // coupure brutale, comme un câble débranché
      client.options.reconnectPeriod = OFFLINE_SECONDS * 1000;
      setTimeout(() => (client.options.reconnectPeriod = 1000), OFFLINE_SECONDS * 1000 + 500);
    }, 5000);
  }
}

console.log(`Simulation : ${MONITORS} moniteur(s) → ${URL}`);
for (let i = 0; i < MONITORS; i++) startMonitor(i);
