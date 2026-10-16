import { randomUUID } from 'node:crypto';

import type { DomainEvent } from './domain-event';

export abstract class AggregateRoot {
  private domainEvents: DomainEvent<Readonly<Record<string, unknown>>>[] = [];

  protected recordDomainEvent(
    eventName: string,
    aggregateId: string,
    occurredAt: Date,
    payload: Readonly<Record<string, unknown>>,
  ): void {
    this.domainEvents.push(
      Object.freeze({
        eventId: randomUUID(),
        eventName,
        aggregateId,
        occurredAt: occurredAt.toISOString(),
        payload: Object.freeze({ ...payload }),
      }),
    );
  }

  pullDomainEvents(): readonly DomainEvent<Readonly<Record<string, unknown>>>[] {
    const events = this.domainEvents;
    this.domainEvents = [];
    return events;
  }
}
