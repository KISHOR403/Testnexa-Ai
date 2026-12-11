const express = require('express');
const {
    getDepthConfig,
    generateTestCases,
    getTestHistory,
    getGenerationStatus,
    analyzeRequirement,
    regenerateSingleTestCase
} = require('../controllers/generate.controller');
const { submitContact } = require('../controllers/contact.controller');
const { protect } = require('../middleware/auth.middleware');
const { contactRateLimiter, generationRateLimiter } = require('../middleware/rateLimiter.middleware');

const router = express.Router();

// GET /api/v1/config/depth - Shared coverage depth & canonical test types config
router.get('/config/depth', getDepthConfig);

// POST /api/v1/generate/analyze - Analyze requirement before generation (requires auth, stateless)
router.post('/generate/analyze', protect, analyzeRequirement);
router.post('/generations/analyze', protect, analyzeRequirement);
router.post('/ai/analyze', protect, analyzeRequirement);

// POST /api/v1/generate/regenerate-case - Regenerate individual test case (requires auth)
router.post('/generate/regenerate-case', protect, regenerateSingleTestCase);

// POST /api/v1/ai/generate-suite - Canonical single-transaction suite generation (JSON or SSE stream)
router.post('/ai/generate-suite', protect, generationRateLimiter, generateTestCases);
router.post('/generate', protect, generationRateLimiter, generateTestCases);
router.post('/generations', protect, generationRateLimiter, generateTestCases);

// GET /api/v1/generations/:id - Get generation status (strictly protected)
router.get('/generations/:id', protect, getGenerationStatus);

// GET /api/v1/history - Get test generation history (requires auth)
router.get('/history', protect, getTestHistory);

// POST /api/v1/contact - Public contact & support form with spam protection & rate limiting
router.post('/contact', contactRateLimiter, submitContact);

module.exports = router;

