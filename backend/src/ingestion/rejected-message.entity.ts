import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

/**
 * « Dead letter » : messages MQTT reçus mais inexploitables.
 * On les garde tels quels pour l'analyse plutôt que de les jeter : rien de ce qu'envoie un moniteur n'est perdu.
 */
@Entity({ name: 'rejected_messages' })
export class RejectedMessage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 255 })
  topic: string;

  @Column({ type: 'text' })
  payload: string;

  @Column({ type: 'text' })
  reason: string;

  @CreateDateColumn({ name: 'received_at', type: 'timestamptz' })
  receivedAt: Date;
}