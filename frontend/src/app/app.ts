import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { AlertCard } from './alert-card';
import { alarmLevel } from './alarm-level';
import { AlarmSoundService } from './alarm-sound.service';
import { Alert, COMMAND_STATUS_LABELS, SIGN_LABELS, VitalSign } from './models';
import { VitalsService } from './vitals.service';

@Component({
  selector: 'app-root',
  imports: [AlertCard, DatePipe, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly vitals = inject(VitalsService);
  protected readonly sound = inject(AlarmSoundService);
  protected readonly signs: VitalSign[] = ['SPO2', 'TEMPERATURE', 'HEART_RATE'];
  protected readonly labels = SIGN_LABELS;
  protected readonly statusLabels = COMMAND_STATUS_LABELS;
  protected readonly intervals = [1, 2, 5, 10, 30];

  constructor() {
    // Le son suit l'état : il démarre avec une alerte ouverte et s'arrête quand tout est acquitté.
    effect(() => this.sound.update(alarmLevel(this.vitals.alerts())));
  }

  protected onAcknowledge(alert: Alert) {
    this.vitals.acknowledge(alert, 'Poste infirmier');
  }

  protected onIntervalChange(deviceId: string, event: Event) {
    const seconds = Number((event.target as HTMLSelectElement).value);
    if (seconds) this.vitals.sendCommand(deviceId, 'SET_INTERVAL', { seconds });
  }
}