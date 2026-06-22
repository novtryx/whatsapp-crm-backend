import { Injectable } from '@nestjs/common';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';

const PRESENCE_TTL_SECONDS = 60;

@Injectable()
export class PresenceService {
  constructor(@InjectRedis() private readonly redis: Redis) {}

  private key(agentId: string): string {
    return `presence:${agentId}`;
  }

  // ── Mark Agent Online ───────────────────────────────────────────────────

  async setOnline(agentId: string): Promise<void> {
    await this.redis.set(this.key(agentId), '1', 'EX', PRESENCE_TTL_SECONDS);
  }

  // ── Heartbeat (resets TTL) ───────────────────────────────────────────────

  async heartbeat(agentId: string): Promise<void> {
    await this.redis.expire(this.key(agentId), PRESENCE_TTL_SECONDS);
  }

  // ── Mark Agent Offline ───────────────────────────────────────────────────

  async setOffline(agentId: string): Promise<void> {
    await this.redis.del(this.key(agentId));
  }

  // ── Check If Agent Is Online ─────────────────────────────────────────────

  async isOnline(agentId: string): Promise<boolean> {
    const result = await this.redis.exists(this.key(agentId));
    return result === 1;
  }

  // ── Get All Online Agents In Workspace ───────────────────────────────────

  async getOnlineAgents(agentIds: string[]): Promise<string[]> {
    if (agentIds.length === 0) return [];

    const pipeline = this.redis.pipeline();
    agentIds.forEach((id) => pipeline.exists(this.key(id)));

    const results = await pipeline.exec();

    return agentIds.filter((_, index) => results?.[index]?.[1] === 1);
  }
}