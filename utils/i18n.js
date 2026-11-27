/**
 * Minimales i18n fuer Bonk: Deutsch und Englisch.
 *
 * Antworten auf einen Befehl richten sich nach der Discord-Sprache dessen, der
 * ihn ausfuehrt (interaction.locale). Die Server-Sprache (guildLocale) steht bei
 * Nicht-Community-Servern fast immer auf en-US, auch bei deutschen Servern, und
 * taugt deshalb nicht als Standard.
 *
 * Nutzung:
 *   const { langOf, makeL } = require("./i18n");
 *   const L = makeL(langOf(interaction));
 *   L("Nutzer nicht gefunden!", "User not found!")
 */

const SUPPORTED = ["de", "en"];

/** "de" fuer alle deutschen Locales (de, de-DE, de-AT …), sonst "en". */
function langOf(source) {
    let locale = "";
    if (typeof source === "string") locale = source;
    else if (source && typeof source === "object") {
        locale = source.locale || source.preferredLocale || source.guildLocale || "";
    }
    return String(locale).toLowerCase().startsWith("de") ? "de" : "en";
}

/** Liefert eine Funktion L(de, en), die den Text der gewaehlten Sprache zurueckgibt. */
function makeL(lang) {
    const isDe = lang === "de";
    return (de, en) => (isDe ? de : en);
}

module.exports = { SUPPORTED, langOf, makeL };
