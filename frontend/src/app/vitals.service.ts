import { HttpClient } from '@angular/common/http';
import { DestroyRef, Injectable, InjectionToken, computed, inject, signal } from '@angular/core';
import { io } from 'socket.io-client';
import {
  Alert, AlertAcknowledgedData, AlertCreatedData, CommandType, CommandUpdatedData, EventEnvelope, MeasurementRecordedData, MonitorCommand,
} from './models';
import {
  LatestCommands, LatestVitals, applyAlertAcknowledged, applyAlertCreated, applyCommand, applyCommandUpdated, applyMeasurement,
} from './vitals.reducers';

export const API_URL = new InjectionToken<string>('API_URL', { factory: () => 'http://localhost:3000' });

@Injectable({ providedIn: 'root' })
export class VitalsService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(API_URL);

  private readonly _alerts = signal<Alert[]>([]);
  private readonly _latest = signal<LatestVitals>({});
  private readonly _connected = signal(false);
  private readonly _commands = signal<LatestCommands>({});
  private readonly _commandError = signal<string | null>(null);

  readonly alerts = this._alerts.asReadonly();
  readonly latest = this._latest.asReadonly();
  readonly connected = this._connected.asReadonly();
  readonly commands = this._commands.asReadonly();
  readonly commandError = this._commandError.asReadonly();
  readonly criticalCount = computed(() => this._alerts().filter((a) => a.severity === 'CRITICAL').length);
  readonly patientIds = computed(() => Object.keys(this._latest()).sort());
  /** Moniteur qui suit chaque patient (déduit de la dernière mesure reçue). */
  readonly deviceByPatient = computed(() => {
    const map: Record<string, string> = {};
    for (const [patientId, signs] of Object.entries(this._latest())) {
      const last = Object.values(signs).sort((a, b) => (a!.measuredAt < b!.measuredAt ? 1 : -1))[0];
      if (last) map[patientId] = last.deviceId;
    }
    return map;
  });

  constructor() {
    const socket = io(this.apiUrl, { transports: ['websocket'] });
    socket.on('connect', () => {
      this._connected.set(true);
      this.loadOpenAlerts(); // à chaque (re)connexion, on resynchronise l'état depuis l'API
    });
    socket.on('disconnect', () => this._connected.set(false));
    socket.on('alert.created', (e: EventEnvelope<AlertCreatedData>) => this._alerts.update((a) => applyAlertCreated(a, e)));
    socket.on('alert.acknowledged', (e: EventEnvelope<AlertAcknowledgedData>) =>
      this._alerts.update((a) => applyAlertAcknowledged(a, e)),
    );
    socket.on('measurement.recorded', (e: EventEnvelope<MeasurementRecordedData>) =>
      this._latest.update((l) => applyMeasurement(l, e)),
    );
    socket.on('command.updated', (e: EventEnvelope<CommandUpdatedData>) => this._commands.update((c) => applyCommandUpdated(c, e)));
    inject(DestroyRef).onDestroy(() => socket.close());
  }

  loadOpenAlerts() {
    this.http.get<Alert[]>(`${this.apiUrl}/alerts?status=open`).subscribe((alerts) => this._alerts.set(alerts));
  }

  acknowledge(alert: Alert, by: string) {
    // Mise à jour optimiste : l'alerte disparaît tout de suite, l'événement serveur confirmera.
    this._alerts.update((list) => list.filter((a) => a.id !== alert.id));
    this.http.patch<Alert>(`${this.apiUrl}/alerts/${alert.id}/acknowledge`, { by }).subscribe({
      error: () => this._alerts.update((list) => [alert, ...list]),
    });
  }

  sendCommand(deviceId: string, type: CommandType, params: { seconds?: number } = {}) {
    this._commandError.set(null);
    this.http
      .post<MonitorCommand>(`${this.apiUrl}/monitors/${encodeURIComponent(deviceId)}/commands`, { type, params, requestedBy: 'Poste infirmier' })
      .subscribe({
        next: (command) => this._commands.update((c) => applyCommand(c, command)),
        error: () => this._commandError.set(`La commande n'a pas pu être enregistrée pour ${deviceId}. Réessayez.`),
      });
  }
}