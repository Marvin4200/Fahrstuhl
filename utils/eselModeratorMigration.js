// Ein einziger Schalter fuer die frueher ausgelagerten Funktionen (Moderation, AutoMod,
// Welcome, Reaction Roles, Leveling, Tickets, Temp-Voice, Server-Logging, Social Alerts,
// Freegames, Server-Backup). Fahrstuhl ist seitdem ein reiner Fun-Bot.
//
// Auf false stellen, um alle betroffenen Funktionen wieder freizuschalten -- nichts wurde
// geloescht, die Stellen haben nur einen fruehen Ausstieg. Der Name ist historisch (die
// Funktionen waren zu EselModerator umgezogen) und bleibt, damit die vielen Aufrufer
// unveraendert bleiben.
const MIGRATED_TO_ESELMODERATOR = true;

function migrationRedirectMessage(featureLabel) {
    return {
        content: `ℹ️ **${featureLabel}** gibt es im Fahrstuhl-Bot nicht mehr. Fahrstuhl konzentriert sich auf die Fun- und Voice-Befehle.`,
    };
}

module.exports = {
    MIGRATED_TO_ESELMODERATOR,
    migrationRedirectMessage,
};
