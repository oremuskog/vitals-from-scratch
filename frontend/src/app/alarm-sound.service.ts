import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { ALARM_PATTERNS, AlarmLevel } from './alarm-level';

/**
 * Alarme sonore générée avec la Web Audio API (aucun fichier audio à charger).
 *
 * Contrainte navigateur : le son ne peut démarrer qu'après un geste de l'utilisateur (politique d'autoplay).
 * D'où le bouton « Activer le son » : sans lui, l'écran afficherait l'alarme mais resterait muet.
 */
@Injectable({ providedIn: 'root' })
export class AlarmSoundService {
  private context?: AudioContext;
  private timer?: ReturnType<typeof setInterval>;
  private playing: AlarmLevel = 'NONE';

  private readonly _enabled = signal(false);
  private readonly _silencedUntil = signal<number | null>(null);
  readonly enabled = this._enabled.asReadonly();
  readonly silencedUntil = this._silencedUntil.asReadonly();
  readonly silenced = computed(() => (this._silencedUntil() ?? 0) > Date.now());

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.stop();
      void this.context?.close();
    });
  }

  /** À appeler depuis un clic. */
  async enable() {
    this.context ??= new AudioContext();
    await this.context.resume();
    this._enabled.set(true);
  }

  /** Pause temporaire (2 min par défaut) : l'alarme reprend seule si l'alerte n'est toujours pas acquittée. */
  silence(minutes = 2) {
    const until = Date.now() + minutes * 60_000;
    this._silencedUntil.set(until);
    this.stop();
    setTimeout(() => {
      if (this._silencedUntil() === until) this._silencedUntil.set(null);
    }, minutes * 60_000);
  }

  /** Synchronise le son avec le niveau courant. Appelé par un effect() du composant. */
  update(level: AlarmLevel) {
    const effective = this._enabled() && !this.silenced() ? level : 'NONE';
    if (effective === this.playing) return;
    this.stop();
    this.playing = effective;
    if (effective === 'NONE') return;
    const pattern = ALARM_PATTERNS[effective];
    const burst = () => this.playBurst(pattern);
    burst();
    this.timer = setInterval(burst, pattern.repeatMs);
  }

  private stop() {
    clearInterval(this.timer);
    this.timer = undefined;
    this.playing = 'NONE';
  }

  private playBurst(p: (typeof ALARM_PATTERNS)['HIGH']) {
    const ctx = this.context;
    if (!ctx) return;
    let t = ctx.currentTime;
    for (let i = 0; i < p.beeps; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = p.frequency;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.25, t + 0.01); // attaque douce : évite les « clics »
      gain.gain.exponentialRampToValueAtTime(0.0001, t + p.beepMs / 1000);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + p.beepMs / 1000 + 0.02);
      t += (p.beepMs + p.gapMs) / 1000;
    }
  }
}