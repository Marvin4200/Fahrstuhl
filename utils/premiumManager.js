/**
 * Premium Manager
 *
 * Seit dem Umzug zu txxle.de gibt es kein Premium mehr: jeder Nutzer und jeder
 * Server bekommt alle Funktionen (entspricht der frueheren Pro-Stufe). Die
 * Schnittstelle bleibt gleich, damit die vielen Aufrufer unveraendert laufen.
 * Die Premium-Datenbank wird weiterhin initialisiert, weil andere Tabellen
 * (z.B. Event-/Reminder-Logs) darin liegen.
 */

const PremiumDatabase = require('./premiumDatabase');

class PremiumManager {
    constructor() {
        this.db = PremiumDatabase;
    }

    async initialize() {
        await this.db.init();
        console.log('✓ Premium Manager initialized');
    }

    // Check if user has premium
    async isPremium(_userId) {
        return true;
    }

    // Check if user has pro tier
    async isPro(_userId) {
        return true;
    }

    // Check if command is available for user
    async isCommandAvailable(_commandName, _userId) {
        return true;
    }

    // Activate premium (basic by default)
    // Default is one MONTH, not one year — the advertised price is monthly, and
    // the old 365 default silently handed out a full year to any call path that
    // omitted daysValid.
    // mode: 'extend' (default, tops up remaining time) | 'set' (absolute term)
    async activatePremium(userId, daysValid = 30, tier = 'basic', mode = 'extend') {
        await this.db.activate(userId, daysValid, tier, mode);
        const info = await this.db.getUserInfo(userId);
        return info;
    }

    // Activate pro tier
    async activatePro(userId, daysValid = 30) {
        return this.activatePremium(userId, daysValid, 'pro');
    }

    // Deactivate premium
    async deactivatePremium(userId) {
        await this.db.deactivate(userId);
    }

    // Get user info
    async getUserInfo(userId) {
        return await this.db.getUserInfo(userId);
    }

    // Get all premium users
    async getAllPremium() {
        return await this.db.getAllPremium();
    }

    // ── Guild plans ──────────────────────────────────────────────────────────

    /** Effective plan for a guild: seit der Abschaffung von Premium immer alles frei. */
    async getGuildTier(guildId, ownerId = null) {
        return { tier: 'pro', hasPremium: true, isPro: true, expiresAt: null, source: 'free', purchasedBy: null };
    }

    async activateGuildPlan(guildId, daysValid = 30, tier = 'basic', purchasedBy = null, mode = 'extend') {
        return await this.db.activateGuild(guildId, daysValid, tier, purchasedBy, mode);
    }

    async deactivateGuildPlan(guildId) {
        await this.db.deactivateGuild(guildId);
    }

    async getAllGuildPlans() {
        return await this.db.getAllGuildPlans();
    }

    // ── Webhook idempotency ──────────────────────────────────────────────────

    async wasEventProcessed(eventId) {
        return await this.db.wasEventProcessed(eventId);
    }

    async markEventProcessed(eventId, source = 'stripe') {
        return await this.db.markEventProcessed(eventId, source);
    }

    // ── Reminder dedup ───────────────────────────────────────────────────────

    async wasReminderSent(targetKey, expiresAt, milestone) {
        return await this.db.wasReminderSent(targetKey, expiresAt, milestone);
    }

    async markReminderSent(targetKey, expiresAt, milestone) {
        return await this.db.markReminderSent(targetKey, expiresAt, milestone);
    }

    async pruneReminderLog(olderThanDays = 120) {
        return await this.db.pruneReminderLog(olderThanDays);
    }
}

module.exports = new PremiumManager();
