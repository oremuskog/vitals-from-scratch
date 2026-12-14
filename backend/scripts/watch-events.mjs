#!/usr/bin/env node
/**
 * Affiche dans le terminal les événements temps réel diffusés par l'API (Socket.IO).
 *   node scripts/watch-events.mjs
 */
import { io } from 'socket.io-client';

const socket = io(process.env.API_URL ?? 'http://localhost:3000', { transports: ['websocket'] });
socket.on('connect', () => console.log("Connecté à l'API, en attente d'événements…"));
socket.on('disconnect', () => console.log('Déconnecté'));
socket.onAny((type, event) => console.log(new Date().toISOString(), type, JSON.stringify(event.data)));