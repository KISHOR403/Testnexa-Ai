/**
 * Case Review, Edit & Requirements Validation Schemas
 * Joi validators, text sanitizers, HTML rejection, and credential detection warnings.
 */

const Joi = require('joi');

const CANONICAL_TYPES = ['functional', 'negative', 'edge', 'non_functional', 'security', 'api'];
const SEVERITY_ALLOWLIST = ['Critical', 'Major', 'Minor', 'Trivial'];
const PRIORITY_ALLOWLIST = ['high', 'medium-high', 'medium', 'low'];
const TESTING_METHOD_ALLOWLIST = ['manual', 'automated', 'api'];

/**
 * Strips control characters except standard whitespace (newlines, tabs)
 */
function stripControlChars(str) {
    if (typeof str !== 'string') return str;
    return str.replace(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/g, '');
}

/**
 * Checks for presence of actual HTML/XSS tags while permitting placeholder tokens like <valid_email>
 */
function containsHtml(str) {
    if (typeof str !== 'string') return false;
    // Strip legitimate QA placeholder tokens (<valid_email>, <ui_action>, etc.) before HTML tag inspection
    const withoutPlaceholders = str.replace(/<[a-z0-9]+(?:_[a-z0-9]+)+>/gi, '');
    return /<\/?(?:script|style|iframe|object|embed|svg|img|div|span|p|a|form|input|button|textarea|select|table|tr|td|th|h[1-6]|ul|ol|li|br|hr|body|html|head|meta|link)\b[^>]*>/i.test(withoutPlaceholders)
        || /<\/[a-z]+\s*>/i.test(withoutPlaceholders)
        || /<[a-z][a-z0-9]*\s+[a-z-]+=['"][^>]*>/i.test(withoutPlaceholders);
}

/**
 * Scans text content for realistic or leaked credentials, tokens, or hashes
 * Returns an array of human-readable warnings
 */
function detectCredentialWarnings(obj) {
    const warnings = [];
    const textPieces = [];

    function collectText(val, path = '') {
        if (!val) return;
        if (typeof val === 'string') {
            textPieces.push({ text: val, path });
        } else if (Array.isArray(val)) {
            val.forEach((item, idx) => collectText(item, `${path}[${idx}]`));
        } else if (typeof val === 'object') {
            Object.entries(val).forEach(([k, v]) => collectText(v, path ? `${path}.${k}` : k));
        }
    }

    collectText(obj);

    const patterns = [
        { regex: /password\s*[:=]\s*['"]?[^'"\s]{4,}['"]?/i, label: 'Password pattern detected (e.g., password=...)' },
        { regex: /(?:bearer\s+[a-zA-Z0-9_\-\.]{20,}|(?:api[_-]?key|access[_-]?token|auth[_-]?token)\s*[:=]\s*['"]?[a-zA-Z0-9_\-\.]{16,}['"]?)/i, label: 'API key or access token pattern detected' },
        { regex: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/, label: 'JWT token pattern detected' },
        { regex: /\b[a-fA-F0-9]{32,64}\b/, label: 'Suspicious 32+ character hex string detected (possible secret or raw hash)' },
        { regex: /\b(?:[A-Za-z0-9+/]{4}){8,}(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?\b/, label: 'Suspicious base64-encoded credential or secret detected' }
    ];

    for (const { text, path } of textPieces) {
        for (const p of patterns) {
            if (p.regex.test(text)) {
                const msg = `${p.label} in ${path || 'field'}.`;
                if (!warnings.includes(msg)) warnings.push(msg);
            }
        }
    }

    return warnings;
}

/**
 * Recursive custom sanitizer that strips control chars and checks for HTML
 */
function sanitizeAndValidateStrings(value, helpers) {
    if (typeof value === 'string') {
        if (containsHtml(value)) {
            return helpers.error('custom.containsHtml', { field: helpers.state.path.join('.') });
        }
        return stripControlChars(value);
    }
    return value;
}

// 1. Approval action schema
const approvalSchema = Joi.object({
    action: Joi.string().valid('approve', 'reject', 'reset').required(),
    version: Joi.number().integer().min(1).required(),
    reason: Joi.when('action', {
        is: 'reject',
        then: Joi.string().trim().min(5).max(500).required().messages({
            'string.min': 'Rejection reason must be between 5 and 500 characters',
            'string.max': 'Rejection reason must be between 5 and 500 characters',
            'any.required': 'Rejection reason is required when action is reject'
        }),
        otherwise: Joi.string().trim().max(500).allow('', null).optional()
    })
});

// 2. Approve Remaining schema
const approveRemainingSchema = Joi.object({
    caseIds: Joi.array().items(Joi.string().trim()).min(1).required(),
    expectedCount: Joi.number().integer().min(1).required()
});

// 3. Approvals Undo schema
const undoApprovalSchema = Joi.object({
    batchId: Joi.string().trim().optional(),
    caseIds: Joi.array().items(Joi.string().trim()).min(1).optional()
}).or('batchId', 'caseIds');

const PLACEHOLDER_RE = /^<[a-z0-9_.-]+>$/i;

function isPlaceholderValue(val) {
    return typeof val === 'string' && PLACEHOLDER_RE.test(val.trim());
}

function validateStructuredDataValue(obj, helpers) {
    const dt = String(obj?.dataType || 'string').trim().toLowerCase();
    const cls = String(obj?.classification || 'valid').trim().toLowerCase();
    const raw = obj?.value;

    if (raw === null || raw === undefined) return obj;
    if (typeof raw !== 'string') {
        return helpers.error('any.invalid', { message: 'Test data value must be a string' });
    }
    const trimmed = raw.trim();
    if (!trimmed || isPlaceholderValue(trimmed) || cls === 'invalid' || cls === 'empty') {
        return obj;
    }

    if (dt === 'json' || dt === 'object' || dt === 'array') {
        try {
            JSON.parse(trimmed);
        } catch (_) {
            return helpers.message(`Test data "${obj.name}" with dataType "${dt}" must be valid JSON`);
        }
    } else if (dt === 'number' || dt === 'integer' || dt === 'float') {
        if (!Number.isFinite(Number(trimmed))) {
            return helpers.message(`Test data "${obj.name}" with dataType "${dt}" must be a valid number`);
        }
    } else if (dt === 'boolean') {
        if (!['true', 'false'].includes(trimmed.toLowerCase())) {
            return helpers.message(`Test data "${obj.name}" with dataType "boolean" must be true or false`);
        }
    }

    return obj;
}

function validateStepSequence(steps, helpers) {
    if (!Array.isArray(steps)) return steps;
    const explicitNumbers = steps
        .map(s => s?.stepNumber)
        .filter(n => n !== undefined && n !== null);
    if (explicitNumbers.length > 0 && new Set(explicitNumbers).size !== explicitNumbers.length) {
        return helpers.message('Test steps contain duplicate stepNumber values');
    }
    return steps;
}

function sanitizeLogData(input) {
    if (!input || typeof input !== 'object') return input;
    const redactedKeys = new Set([
        'testData', 'testDataStructured', 'test_data', 'password', 'token',
        'secret', 'authorization', 'steps', 'preconditions', 'rejected_reason', 'rejectedReason'
    ]);
    const out = {};
    for (const [k, v] of Object.entries(input)) {
        if (redactedKeys.has(k)) {
            out[k] = Array.isArray(v) ? `[${v.length} items redacted]` : '[redacted]';
        } else if (v && typeof v === 'object' && !Array.isArray(v)) {
            out[k] = sanitizeLogData(v);
        } else {
            out[k] = v;
        }
    }
    return out;
}

// 4. Test Step item schema
const stepItemSchema = Joi.object({
    stepNumber: Joi.number().integer().min(1).max(100).optional(),
    action: Joi.string().trim().min(1).max(400).required(),
    expected: Joi.string().trim().min(1).max(400).optional(),
    expectedResult: Joi.string().trim().min(1).max(400).optional(),
    data: Joi.string().trim().max(400).allow('', null).optional(),
    testDataReference: Joi.string().trim().max(400).allow('', null).optional()
}).or('expected', 'expectedResult');

const testDataItemSchema = Joi.object({
    name: Joi.string().trim().min(1).max(120).required(),
    value: Joi.string().trim().max(2000).allow('', null).required(),
    dataType: Joi.string().trim().valid('string', 'number', 'integer', 'float', 'boolean', 'json', 'object', 'array', 'email', 'date', 'url').default('string'),
    classification: Joi.string().trim().valid('valid', 'invalid', 'boundary', 'empty', 'sample', 'reference').default('valid')
}).custom(validateStructuredDataValue);

const requirementReferenceItemSchema = Joi.object({
    requirementId: Joi.string().trim().min(1).max(80).required(),
    requirementTitle: Joi.string().trim().max(300).allow('', null).optional(),
    acceptanceCriterionRef: Joi.string().trim().max(120).allow('', null).optional(),
    sourceDocumentId: Joi.string().trim().max(120).allow('', null).optional(),
    sourceLocation: Joi.string().trim().max(300).allow('', null).optional(),
    traceabilityStatus: Joi.string().trim().valid('Linked', 'Unlinked').optional()
});

const normalizeTypeInput = (val, helpers) => {
    const norm = String(val || '').toLowerCase().replace(/[\s-]/g, '_');
    if (norm === 'edge_case') return 'edge';
    if (norm === 'nonfunctional') return 'non_functional';
    if (!CANONICAL_TYPES.includes(norm)) {
        return helpers.error('any.invalid');
    }
    return norm;
};

const normalizePriorityInput = (val, helpers) => {
    const norm = String(val || '').trim().toLowerCase().replace(/[_\s]+/g, '-');
    if (!PRIORITY_ALLOWLIST.includes(norm)) {
        return helpers.error('any.invalid');
    }
    return norm;
};

const normalizeSeverityInput = (val, helpers) => {
    const found = SEVERITY_ALLOWLIST.find(s => s.toLowerCase() === String(val || '').trim().toLowerCase());
    if (!found) {
        return helpers.error('any.invalid');
    }
    return found;
};

const normalizeReviewStatusInput = (val, helpers) => {
    const norm = String(val || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
    if (norm === 'needs_review' || norm === 'pending') return 'pending';
    if (norm === 'approved' || norm === 'ready') return 'approved';
    if (norm === 'rejected') return 'rejected';
    return helpers.error('any.invalid');
};

const commonEditableFields = {
    version: Joi.number().integer().min(1).optional(),
    suiteId: Joi.string().trim().min(2).max(120).optional(),
    testCaseId: Joi.string().trim().min(3).max(64).pattern(/^[A-Za-z0-9_-]+$/).optional(),
    title: Joi.string().trim().min(5).max(140),
    description: Joi.string().trim().max(2000).allow('', null).optional(),
    type: Joi.string().trim().custom(normalizeTypeInput),
    category: Joi.string().trim().optional(),
    testingMethod: Joi.string().trim().lowercase().valid(...TESTING_METHOD_ALLOWLIST).optional(),
    priority: Joi.string().trim().custom(normalizePriorityInput),
    severity: Joi.string().trim().custom(normalizeSeverityInput).optional(),
    preconditions: Joi.alternatives().try(
        Joi.array().items(Joi.string().trim().max(300)).max(15),
        Joi.string().trim().max(600).allow('')
    ).optional(),
    steps: Joi.array().items(stepItemSchema).min(1).max(30).custom(validateStepSequence),
    testData: Joi.alternatives().try(
        Joi.array().items(testDataItemSchema).max(30),
        Joi.string().trim().max(2000).allow('', null)
    ).optional(),
    testDataStructured: Joi.array().items(testDataItemSchema).max(30).optional(),
    expected: Joi.string().trim().max(600).allow('', null).optional(),
    expectedResult: Joi.string().trim().max(600).allow('', null).optional(),
    overallExpectedResult: Joi.string().trim().max(600).allow('', null).optional(),
    tags: Joi.array().items(Joi.string().trim().max(30)).max(10).optional(),
    requirement_ids: Joi.array().items(Joi.string().trim()).max(15).optional(),
    requirementReferences: Joi.array().items(requirementReferenceItemSchema).max(15).optional(),
    rationale: Joi.string().trim().max(300).allow('', null).optional(),
    reviewStatus: Joi.string().trim().custom(normalizeReviewStatusInput).optional(),
    approval_status: Joi.string().trim().custom(normalizeReviewStatusInput).optional(),
    rejectedReason: Joi.string().trim().max(500).allow('', null).optional(),
    rejected_reason: Joi.string().trim().max(500).allow('', null).optional(),
    confirmUnlinked: Joi.boolean().optional()
};

// 5. Case Edit / Proposal Schema (Full PUT update)
const caseEditSchema = Joi.object({
    ...commonEditableFields,
    title: commonEditableFields.title.required(),
    type: commonEditableFields.type.required(),
    priority: commonEditableFields.priority.required(),
    steps: commonEditableFields.steps.required()
});

// 5a. Case Partial Update Schema (PATCH update — preserves omitted fields)
const casePatchSchema = Joi.object(commonEditableFields).min(1);

// 5b. Manual Test Case Create Schema
const caseCreateSchema = caseEditSchema.keys({
    id: Joi.string().trim().min(3).max(64).pattern(/^[A-Za-z0-9_-]+$/).optional(),
    key: Joi.string().trim().min(3).max(64).pattern(/^[A-Za-z0-9_-]+$/).optional(),
    severity: Joi.string().trim().custom(normalizeSeverityInput).default('Major'),
    expectedResult: Joi.string().trim().min(3).max(600).optional(),
    overallExpectedResult: Joi.string().trim().min(3).max(600).optional(),
    expected: Joi.string().trim().min(3).max(600).optional()
}).or('expectedResult', 'overallExpectedResult', 'expected');

// 6. Regenerate Preview schema
const regeneratePreviewSchema = Joi.object({
    instruction: Joi.string().trim().max(200).allow('', null).optional()
});

// 7. Regenerate Apply schema
const regenerateApplySchema = Joi.object({
    version: Joi.number().integer().min(1).required(),
    proposal: caseEditSchema.required()
});

// 8. Manual Requirement Create schema
const requirementCreateSchema = Joi.object({
    suiteId: Joi.string().trim().required(),
    title: Joi.string().trim().min(5).max(200).required(),
    description: Joi.string().trim().max(2000).allow('', null).optional(),
    priority: Joi.string().trim().lowercase().valid(...PRIORITY_ALLOWLIST).default('medium'),
    source_quote: Joi.string().trim().max(2000).allow('', null).optional()
});

// 9. Requirement Update schema
const requirementUpdateSchema = Joi.object({
    version: Joi.number().integer().min(1).optional(),
    title: Joi.string().trim().min(5).max(200).optional(),
    description: Joi.string().trim().max(2000).allow('', null).optional(),
    priority: Joi.string().trim().lowercase().valid(...PRIORITY_ALLOWLIST).optional()
}).min(1);

// 10. Requirement Link schema
const linkRequirementSchema = Joi.object({
    caseId: Joi.string().trim().required(),
    rationale: Joi.string().trim().max(500).allow('', null).optional()
});

module.exports = {
    CANONICAL_TYPES,
    SEVERITY_ALLOWLIST,
    PRIORITY_ALLOWLIST,
    TESTING_METHOD_ALLOWLIST,
    stripControlChars,
    containsHtml,
    detectCredentialWarnings,
    sanitizeAndValidateStrings,
    sanitizeLogData,
    approvalSchema,
    approveRemainingSchema,
    undoApprovalSchema,
    caseEditSchema,
    casePatchSchema,
    caseCreateSchema,
    regeneratePreviewSchema,
    regenerateApplySchema,
    requirementCreateSchema,
    requirementUpdateSchema,
    linkRequirementSchema
};
