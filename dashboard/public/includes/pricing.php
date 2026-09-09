<?php
/**
 * pricing.php — dashboard-side mirror of utils/pricing.js.
 *
 * Keep the numbers here in sync with utils/pricing.js. Both read the same
 * environment variables, so setting those in the environment keeps the bot and
 * the dashboard aligned without editing either file.
 */

if (!function_exists('pricingNum')) {
    function pricingNum($envKey, $fallback) {
        $raw = getenv($envKey);
        if ($raw === false || $raw === '') return $fallback;
        $val = (float)$raw;
        return $val > 0 ? $val : $fallback;
    }
}

if (!defined('PRICING_LOADED')) {
    define('PRICING_LOADED', true);

    $GLOBALS['PRICING_CURRENCY'] = getenv('PRICING_CURRENCY') ?: 'EUR';

    $GLOBALS['PRICING_TIERS'] = [
        'free' => [
            'key' => 'free',
            'label' => 'Free',
            'emoji' => '🆓',
            'priceMonthly' => 0.0,
            'priceLifetime' => 0.0,
            'cooldownMs' => pricingNum('COOLDOWN_FREE_MS', 90 * 1000),
            'trollDurationMs' => pricingNum('TROLL_DURATION_FREE_MS', 60 * 1000),
            'shieldClaimCooldownMs' => pricingNum('SHIELD_CLAIM_FREE_MS', 2.5 * 3600 * 1000),
            'shieldDurationMs' => pricingNum('SHIELD_DURATION_FREE_MS', 2 * 3600 * 1000),
            'monthlyBonusShields' => 0,
            'claimRequiresDevServer' => true,
            'xpMultiplier' => 1,
            'maxElevatorTargets' => 1,
            'customTrollMessage' => false,
            'customEmbedColor' => false,
            'notifySettings' => false,
        ],
        'basic' => [
            'key' => 'basic',
            'label' => 'Premium',
            'emoji' => '💎',
            'priceMonthly' => pricingNum('PRICE_BASIC_MONTHLY', 2.49),
            'priceLifetime' => pricingNum('PRICE_BASIC_LIFETIME', 14.99),
            'cooldownMs' => pricingNum('COOLDOWN_BASIC_MS', 45 * 1000),
            'trollDurationMs' => pricingNum('TROLL_DURATION_BASIC_MS', 5 * 60 * 1000),
            'shieldClaimCooldownMs' => pricingNum('SHIELD_CLAIM_BASIC_MS', 1.5 * 3600 * 1000),
            'shieldDurationMs' => pricingNum('SHIELD_DURATION_BASIC_MS', 4 * 3600 * 1000),
            'monthlyBonusShields' => (int)pricingNum('MONTHLY_SHIELDS_BASIC', 5),
            'claimRequiresDevServer' => false,
            'xpMultiplier' => pricingNum('XP_MULTIPLIER_BASIC', 1.5),
            'maxElevatorTargets' => 1,
            'customTrollMessage' => false,
            'customEmbedColor' => true,
            'notifySettings' => true,
        ],
        'pro' => [
            'key' => 'pro',
            'label' => 'Pro',
            'emoji' => '👑',
            'priceMonthly' => pricingNum('PRICE_PRO_MONTHLY', 4.99),
            'priceLifetime' => pricingNum('PRICE_PRO_LIFETIME', 29.99),
            'cooldownMs' => pricingNum('COOLDOWN_PRO_MS', 20 * 1000),
            'trollDurationMs' => pricingNum('TROLL_DURATION_PRO_MS', 10 * 60 * 1000),
            'shieldClaimCooldownMs' => pricingNum('SHIELD_CLAIM_PRO_MS', 45 * 60 * 1000),
            'shieldDurationMs' => pricingNum('SHIELD_DURATION_PRO_MS', 8 * 3600 * 1000),
            'monthlyBonusShields' => (int)pricingNum('MONTHLY_SHIELDS_PRO', 15),
            'claimRequiresDevServer' => false,
            'xpMultiplier' => pricingNum('XP_MULTIPLIER_PRO', 2),
            'maxElevatorTargets' => 3,
            'customTrollMessage' => true,
            'customEmbedColor' => true,
            'notifySettings' => true,
        ],
    ];

    // Der frueher hier vorgesehene Stripe-Payment-Links-Checkout wurde nie fertig gebaut
    // (stripeManager.js blieb leer) - Basic/Pro monatlich werden jetzt echt ueber
    // shop.eselbande.com verkauft (Paddle). Lifetime-Preise gibt es dort nicht, deshalb
    // bleiben genau diese beiden Slots leer und fallen weiterhin auf den Support-Server
    // zurueck, statt einen Kauf vorzutaeuschen, den es so nicht gibt.
    $GLOBALS['PRICING_CHECKOUT'] = [
        'basicMonthly'  => getenv('SHOP_URL') ?: 'https://shop.eselbande.com',
        'basicLifetime' => null,
        'proMonthly'    => getenv('SHOP_URL') ?: 'https://shop.eselbande.com',
        'proLifetime'   => null,
    ];

    $GLOBALS['PRICING_SUPPORT_INVITE'] = getenv('SUPPORT_INVITE_URL') ?: 'https://discord.gg/zfzDHKcWDx';

    // Premium ist seit dem EselTokens-Umbau nur noch mit Tokens kaufbar, kein Echtgeld-
    // Direktkauf mehr -- muss mit utils/pricing.js und eseltokens' premiumCatalog.js
    // synchron bleiben.
    $GLOBALS['PRICING_TOKEN_PRICES'] = [
        'basic' => (int)pricingNum('TOKEN_PRICE_BASIC', 3000),
        'pro'   => (int)pricingNum('TOKEN_PRICE_PRO', 6000),
    ];
    $GLOBALS['PRICING_ESELTOKENS_URL'] = getenv('ESELTOKENS_PREMIUM_URL') ?: 'https://eselbande.com/eseltokens/premium';
}

if (!function_exists('pricingTier')) {
    function pricingTier($key) {
        return $GLOBALS['PRICING_TIERS'][$key] ?? $GLOBALS['PRICING_TIERS']['free'];
    }
}

if (!function_exists('pricingFormat')) {
    function pricingFormat($amount) {
        if (!$amount) return '0 €';
        $symbol = ($GLOBALS['PRICING_CURRENCY'] === 'EUR') ? '€' : $GLOBALS['PRICING_CURRENCY'];
        return number_format((float)$amount, 2, ',', '.') . ' ' . $symbol;
    }
}

if (!function_exists('pricingDuration')) {
    function pricingDuration($ms) {
        $seconds = (int)round($ms / 1000);
        if ($seconds < 120) return $seconds . ' Sekunden';

        $minutes = $seconds / 60;
        if ($minutes < 60) {
            return (floor($minutes) == $minutes)
                ? (int)$minutes . ' Minuten'
                : number_format($minutes, 1, ',', '.') . ' Minuten';
        }

        $hours = $minutes / 60;
        if (floor($hours) == $hours) {
            return (int)$hours . ' ' . ((int)$hours === 1 ? 'Stunde' : 'Stunden');
        }
        return number_format($hours, 1, ',', '.') . ' Stunden';
    }
}

if (!function_exists('pricingCooldownSaving')) {
    /** Derived, never hardcoded — the old page claimed 50% while shipping more. */
    function pricingCooldownSaving($tierKey) {
        $free = pricingTier('free')['cooldownMs'];
        $tier = pricingTier($tierKey);
        if ($tierKey === 'free' || !$free) return 0;
        return (int)round((1 - $tier['cooldownMs'] / $free) * 100);
    }
}

if (!function_exists('pricingCheckoutUrl')) {
    /**
     * Buy link for a tier/interval. Zeigt fuer Basic/Pro monatlich auf shop.eselbande.com,
     * das seine eigene Discord-Anmeldung hat - $discordUserId wird deshalb nicht mehr als
     * Query-Parameter angehaengt (das war Stripes client_reference_id-Konvention, fuer den
     * Shop irrelevant). Faellt fuer Lifetime (im Shop nicht im Angebot) weiterhin auf den
     * Support-Server zurueck.
     */
    function pricingCheckoutUrl($tierKey, $interval = 'monthly', $discordUserId = null) {
        $map = [
            'basic:monthly'  => 'basicMonthly',
            'basic:lifetime' => 'basicLifetime',
            'pro:monthly'    => 'proMonthly',
            'pro:lifetime'   => 'proLifetime',
        ];
        $slot = $map["$tierKey:$interval"] ?? null;
        $url = $slot ? ($GLOBALS['PRICING_CHECKOUT'][$slot] ?? null) : null;
        return $url ?: $GLOBALS['PRICING_SUPPORT_INVITE'];
    }
}
