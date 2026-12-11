/**
 * Canonical Coverage Depth & Test Type Configuration
 * Single source of truth shared across Analyze, Generation, Repair, and Frontend UI (via GET /api/v1/config/depth).
 */

const CANONICAL_TEST_TYPES = Object.freeze([
    'functional',
    'negative',
    'edge',
    'non_functional',
    'security',
    'api'
]);

const DEPTH_TIERS = Object.freeze({
    Essential: Object.freeze({
        id: 'Essential',
        key: 'essential',
        detailLevel: 'basic',
        label: 'Essential',
        description: 'Core happy-path and critical validation scenarios',
        minCases: 6,
        maxCases: 8,
        targetCases: 7,
        estimatedCases: 7,
        rangeLabel: '6–8',
        estCountLabel: '~6–8 tests',
        estimatedRuntimeSeconds: 15,
        estTimeLabel: '~15s run',
        defaultCategories: Object.freeze(['functional', 'negative']),
        isRecommended: false,
        maxRepairPasses: 2
    }),
    Standard: Object.freeze({
        id: 'Standard',
        key: 'standard',
        detailLevel: 'medium',
        label: 'Standard',
        description: 'Functional, negative, and edge case coverage',
        minCases: 18,
        maxCases: 24,
        targetCases: 21,
        estimatedCases: 21,
        rangeLabel: '18–24',
        estCountLabel: '~18–24 tests',
        estimatedRuntimeSeconds: 45,
        estTimeLabel: '~45s run',
        defaultCategories: Object.freeze(['functional', 'negative', 'edge']),
        isRecommended: true,
        maxRepairPasses: 2
    }),
    Comprehensive: Object.freeze({
        id: 'Comprehensive',
        key: 'comprehensive',
        detailLevel: 'detailed',
        label: 'Comprehensive',
        description: 'Deep functional, edge, security vectors, and boundary stress',
        minCases: 40,
        maxCases: 55,
        targetCases: 45,
        estimatedCases: 45,
        rangeLabel: '40–55',
        estCountLabel: '~40–55 tests',
        estimatedRuntimeSeconds: 120,
        estTimeLabel: '~2m run',
        defaultCategories: Object.freeze(['functional', 'negative', 'edge', 'security', 'non_functional', 'api']),
        isRecommended: false,
        maxRepairPasses: 2
    })
});

const DETAIL_ALIAS_MAP = {
    basic: 'Essential',
    essential: 'Essential',
    low: 'Essential',
    medium: 'Standard',
    standard: 'Standard',
    detailed: 'Comprehensive',
    comprehensive: 'Comprehensive',
    high: 'Comprehensive'
};

/**
 * Resolves any depth label or backend detailLevel alias ('basic' | 'medium' | 'detailed')
 * to the canonical depth tier object.
 */
function resolveDepthConfig(depthOrDetailLevel) {
    const raw = String(depthOrDetailLevel || 'Standard').trim().toLowerCase();
    const tierId = DETAIL_ALIAS_MAP[raw] || 'Standard';
    return DEPTH_TIERS[tierId];
}

/**
 * Serializes depth configuration for GET /api/v1/config/depth
 */
function getPublicDepthConfig() {
    const tiers = [DEPTH_TIERS.Essential, DEPTH_TIERS.Standard, DEPTH_TIERS.Comprehensive];
    const byKey = {};
    tiers.forEach((tier) => {
        byKey[tier.id] = tier;
        byKey[tier.key] = tier;
        byKey[tier.detailLevel] = tier;
    });
    return {
        tiers,
        byKey,
        canonicalTypes: [...CANONICAL_TEST_TYPES]
    };
}

module.exports = {
    CANONICAL_TEST_TYPES,
    DEPTH_TIERS,
    resolveDepthConfig,
    getPublicDepthConfig
};
