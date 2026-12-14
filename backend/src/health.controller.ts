import { Controller, Get } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { MqttConnection } from './mqtt/mqtt.connection.js';

@Controller('health')
export class HealthController {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly mqtt: MqttConnection,
  ) {}

  @Get()
  async check() {
    await this.dataSource.query('SELECT 1');
    const broker = !this.mqtt.enabled ? 'disabled' : this.mqtt.connected ? 'up' : 'down';
    return { status: 'ok', database: 'up', broker, time: new Date().toISOString() };
  }
}