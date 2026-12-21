import { AgentMessage } from "../types/ai-agent";

// Interface for cache entries
interface CacheEntry {
  response: string;
  timestamp: number;
  ttl: number; // Time to live in milliseconds
}

/**
 * Service for caching AI responses to reduce API calls and improve performance
 */
export class AIResponseCacheService {
  private cache: Map<string, CacheEntry>;
  private readonly DEFAULT_TTL = 30 * 60 * 1000; // 30 minutes
  private readonly MAX_CACHE_SIZE = 1000; // Maximum number of cached responses

  constructor() {
    this.cache = new Map<string, CacheEntry>();
  }

  /**
   * Generate a collision-free cache key from the full message list and model/persona context.
   */
  private generateCacheKey(messages: AgentMessage[], contextKey = ''): string {
    return JSON.stringify({
      ctx: contextKey,
      msgs: messages.map((msg) => [msg.role, msg.content]),
    });
  }

  /**
   * Get a cached response if available
   * @returns The cached response or null if not found or expired
   */
  get(messages: AgentMessage[], contextKey = ''): string | null {
    const key = this.generateCacheKey(messages, contextKey);
    const entry = this.cache.get(key);
    
    if (!entry) {
      return null;
    }
    
    // Check if entry has expired
    if (Date.now() > entry.timestamp + entry.ttl) {
      this.cache.delete(key);
      return null;
    }
    
    return entry.response;
  }

  /**
   * Store a response in the cache
   */
  set(
    messages: AgentMessage[],
    response: string,
    ttl: number = this.DEFAULT_TTL,
    contextKey = '',
  ): void {
    // Lazily purge expired entries before enforcing size cap (avoids uncleared setInterval leaks)
    if (this.cache.size >= this.MAX_CACHE_SIZE) {
      this.cleanupExpiredEntries();
    }
    if (this.cache.size >= this.MAX_CACHE_SIZE) {
      this.removeOldestEntries(Math.floor(this.MAX_CACHE_SIZE * 0.2)); // Remove 20% of oldest entries
    }
    
    const key = this.generateCacheKey(messages, contextKey);
    this.cache.set(key, {
      response,
      timestamp: Date.now(),
      ttl
    });
  }

  /**
   * Remove expired cache entries
   */
  private cleanupExpiredEntries(): void {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.timestamp + entry.ttl) {
        this.cache.delete(key);
      }
    }
  }

  /**
   * Remove oldest entries from cache
   */
  private removeOldestEntries(count: number): void {
    const entries = Array.from(this.cache.entries())
      .sort(([, a], [, b]) => a.timestamp - b.timestamp);
    
    entries.slice(0, count).forEach(([key]) => {
      this.cache.delete(key);
    });
  }

  /**
   * Invalidate a specific cache entry
   */
  invalidate(messages: AgentMessage[], contextKey = ''): void {
    const key = this.generateCacheKey(messages, contextKey);
    this.cache.delete(key);
  }

  /**
   * Clear the entire cache
   */
  clearAll(): void {
    this.cache.clear();
  }

  /**
   * Get cache statistics
   */
  getStats(): { size: number; hitRate: number } {
    const total = this.hitCount + this.missCount;
    return {
      size: this.cache.size,
      hitRate: total > 0 ? this.hitCount / total : 0
    };
  }

  // Stats tracking
  private hitCount = 0;
  private missCount = 0;

  /**
   * Record a cache hit for stats
   */
  recordHit(): void {
    this.hitCount++;
  }

  /**
   * Record a cache miss for stats
   */
  recordMiss(): void {
    this.missCount++;
  }
}

// Create and export singleton instance
export const aiResponseCache = new AIResponseCacheService();
