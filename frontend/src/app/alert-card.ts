import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Alert, SIGN_LABELS } from './models';

@Component({
  selector: 'app-alert-card',
  imports: [DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="card" [class.critical]="isCritical()">
      <header>
        <span class="badge">{{ isCritical() ? 'CRITIQUE' : 'ALERTE' }}</span>
        <strong>{{ alert().patientId }}</strong>
        <span class="muted">{{ label() }} · {{ alert().createdAt | date: 'HH:mm:ss' }}</span>
      </header>
      <p>{{ alert().message }}</p>
      <button type="button" (click)="acknowledge.emit(alert())">Acquitter</button>
    </article>
  `,
  styles: `
    .card { border: 1px solid #f0c36d; border-left: 6px solid #f0a020; background: #fffaf0; border-radius: 8px; padding: 10px 14px; }
    .card.critical { border-color: #f3a3a3; border-left-color: #d62828; background: #fff4f4; }
    header { display: flex; gap: 10px; align-items: baseline; flex-wrap: wrap; }
    .badge { font-size: 11px; font-weight: 700; color: #fff; background: #f0a020; padding: 2px 6px; border-radius: 4px; }
    .critical .badge { background: #d62828; }
    .muted { color: #667; font-size: 13px; }
    p { margin: 6px 0 8px; }
    button { border: 0; background: #1b2a41; color: #fff; padding: 6px 12px; border-radius: 6px; cursor: pointer; }
  `,
})
export class AlertCard {
  readonly alert = input.required<Alert>();
  readonly acknowledge = output<Alert>();
  protected readonly isCritical = computed(() => this.alert().severity === 'CRITICAL');
  protected readonly label = computed(() => SIGN_LABELS[this.alert().sign]);
}
