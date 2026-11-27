const { TIMINGS } = require("./constants");
const PRICING = require("./pricing");

class RateLimiter {
    constructor(cooldownMs = TIMINGS.COMMAND_COOLDOWN) {
        this.cooldowns = new Map();
        this.cooldownMs = cooldownMs;
        this.premiumBypass = new Map(); // userId -> true if premium
    }

    /**
     * Check if user is on cooldown
     * @param {string} userId - User ID
     * @param {string} commandName - Command name
     * @param {boolean} isPremium - Is user premium (reduces cooldown)
     * @returns {object} { ok: boolean, retryAfter: number }
     */
    // Cooldowns per tier — sourced from utils/pricing.js so the numbers the bot
    // enforces and the numbers the sales page advertises can never drift apart.
    // Free used to be 10 minutes, which paywalled the core loop instead of
    // upselling it; see the comment in pricing.js.
    static COOLDOWNS = {
        normal:  PRICING.TIERS.free.cooldownMs,
        premium: PRICING.TIERS.basic.cooldownMs,
        pro:     PRICING.TIERS.pro.cooldownMs,
    };

    check(userId, commandName, isPremium = false, isPro = false) {
        const key = `${userId}:${commandName}`;
        const now = Date.now();
        const lastUsed = this.cooldowns.get(key) || 0;
        const timeSinceLastUse = now - lastUsed;

        const effectiveCooldown = isPro
            ? RateLimiter.COOLDOWNS.pro
            : isPremium
                ? RateLimiter.COOLDOWNS.premium
                : RateLimiter.COOLDOWNS.normal;

        if (timeSinceLastUse < effectiveCooldown) {
            return {
                ok: false,
                retryAfter: effectiveCooldown - timeSinceLastUse,
                isPremium,
                isPro
            };
        }

        this.cooldowns.set(key, now);
        return { ok: true, isPremium, isPro };
    }

    getRetryMessage(retryAfter, isPremium = false, isPro = false) {
        const seconds = Math.ceil(retryAfter / 1000);
        const tierNote = isPro
            ? ` (👑 Pro: ${PRICING.formatDuration(PRICING.TIERS.pro.cooldownMs)} Cooldown)`
            : isPremium
                ? ` (💎 Premium: ${PRICING.formatDuration(PRICING.TIERS.basic.cooldownMs)} Cooldown)`
                : '';
        return `⏱️ Slow down! Try again in ${seconds}s${tierNote}`;
    }

    /**
     * Create a cool-down embed with Discord timestamp
     * Shows when user can use the command again
     */
    getCooldownEmbed(retryAfter, commandName = null, isPremium = false, isPro = false, lang = 'en') {
        const { EmbedBuilder } = require('discord.js');
        const de = lang === 'de';
        const now = Date.now();
        const retryTime = Math.floor((now + retryAfter) / 1000);
        const cmd = commandName ? ` \`/${commandName}\`` : '';

        return new EmbedBuilder()
            .setColor(0xFEE75C)
            .setTitle(de ? '⏱️ Kurz warten' : '⏱️ Command on Cooldown')
            .setDescription(de
                ? `Du musst kurz warten, bevor du${cmd || ' diesen Befehl'} wieder nutzen kannst.`
                : `You need to wait before using${cmd || ' this command'} again.`)
            .addFields({
                name: de ? 'Wieder verfügbar' : 'Available again at',
                value: `<t:${retryTime}:t> (<t:${retryTime}:R>)`,
                inline: false
            });
    }

    /**
     * Set premium status for user
     * @param {string} userId - User ID
     * @param {boolean} isPremium - Premium status
     */
    setPremium(userId, isPremium) {
        if (isPremium) {
            this.premiumBypass.set(userId, true);
        } else {
            this.premiumBypass.delete(userId);
        }
    }

    /**
     * Check if user is premium
     * @param {string} userId - User ID
     * @returns {boolean}
     */
    isPremium(userId) {
        return this.premiumBypass.has(userId);
    }

    clear() {
        this.cooldowns.clear();
    }

    clearUser(userId) {
        for (const key of this.cooldowns.keys()) {
            if (key.startsWith(`${userId}:`)) {
                this.cooldowns.delete(key);
            }
        }
    }

    clearCommand(commandName) {
        for (const key of this.cooldowns.keys()) {
            if (key.endsWith(`:${commandName}`)) {
                this.cooldowns.delete(key);
            }
        }
    }

    /**
     * Get cooldown stats
     * @returns {object}
     */
    getStats() {
        return {
            activeUsers: new Set([...this.cooldowns.keys()].map(k => k.split(':')[0])).size,
            totalCooldowns: this.cooldowns.size,
            premiumUsers: this.premiumBypass.size
        };
    }

    /**
     * Cleanup expired cooldowns
     * @returns {number} Number of cleaned cooldowns
     */
    cleanup() {
        const now = Date.now();
        let cleaned = 0;

        // check() applies the tier-based cooldowns above, not this.cooldownMs —
        // using this.cooldownMs here (default 500ms) would prune entries that are
        // still actively on cooldown and let users bypass the limiter early.
        // Use the longest possible cooldown as the floor.
        const maxCooldownMs = Math.max(
            RateLimiter.COOLDOWNS.normal,
            RateLimiter.COOLDOWNS.premium,
            RateLimiter.COOLDOWNS.pro,
            this.cooldownMs
        );

        for (const [key, lastUsed] of this.cooldowns.entries()) {
            if (now - lastUsed > maxCooldownMs) {
                this.cooldowns.delete(key);
                cleaned++;
            }
        }

        return cleaned;
    }
}

module.exports = RateLimiter;
