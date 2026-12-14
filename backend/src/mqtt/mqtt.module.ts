import { Global, Module } from '@nestjs/common';
import { MqttConnection } from './mqtt.connection.js';

@Global()
@Module({
  providers: [MqttConnection],
  exports: [MqttConnection],
})
export class MqttModule {}