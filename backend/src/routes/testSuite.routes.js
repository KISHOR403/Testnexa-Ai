const express = require('express');
const { protect, optionalProtect } = require('../middleware/auth.middleware');
const {
    listSessions,
    createSession,
    getSession,
    updateSession,
    deleteSession,
    getVersions,
    createVersion,
    createShare,
    getShare,
    revokeShare
} = require('../controllers/session.controller');
const pipelineExportService = require('../services/integrations/pipelineExport.service');
const supabaseService = require('../services/supabaseData.service');

const router = express.Router();

const caseReviewController = require('../controllers/caseReview.controller');

// Shared Suite Export Handler (?approved=only|include_pending)
const handleExportSuite = async (req, res) => {
    try {
        const approvedFilter = String(req.query.approved || 'only').toLowerCase() === 'include_pending'
            ? 'include_pending'
            : 'only';
        const suite = await supabaseService.getSession(req.params.id, req.user?._id || req.user?.id);
        if (!suite) {
            return res.status(404).json({ success: false, message: 'Test suite not found' });
        }
        const specCode = pipelineExportService.generatePlaywrightSuiteCode(suite, { approved: approvedFilter });
        const exportedCount = Number(specCode.exportedCount || 0);
        const skippedCount = Number(specCode.skippedCount || 0);
        const totalCount = Number(specCode.totalEncountered || (exportedCount + skippedCount));

        res.setHeader('X-Exported-Count', String(exportedCount));
        res.setHeader('X-Skipped-Count', String(skippedCount));

        const wantsJson = req.path.endsWith('/export')
            ? (req.query.download !== '1' && req.query.format !== 'file')
            : (req.query.format === 'json' || req.headers.accept?.includes('application/json'));

        if (wantsJson) {
            return res.status(200).json({
                success: true,
                suiteId: req.params.id,
                approvedFilter,
                exportedCount,
                skippedCount,
                totalCount,
                specCode: specCode.toString()
            });
        }

        res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="suite-${req.params.id}.spec.js"`);
        return res.status(200).send(specCode.toString());
    } catch (err) {
        return res.status(500).json({ success: false, message: err.message });
    }
};

router.get('/:id/export', optionalProtect, handleExportSuite);
router.get('/:id/export/playwright', optionalProtect, handleExportSuite);

// Suite Review, Requirements & Review Actions
router.get('/:id/review', optionalProtect, caseReviewController.getSuiteReview);
router.post('/:id/cases', protect, caseReviewController.createCase);
router.get('/:id/requirements', protect, caseReviewController.getSuiteRequirements);
router.post('/:id/approve-remaining', protect, caseReviewController.approveRemaining);

// Share management (strictly owner/authenticated)
router.get('/:id/share', protect, getShare);
router.post('/:id/share', protect, createShare);
router.delete('/:id/share', protect, revokeShare);

// Read test suite: supports authenticated users and shared links (guests & collaborators)
router.get('/:id', optionalProtect, getSession);

// Protected workspace routes
router.get('/', protect, listSessions);
router.post('/', protect, createSession);
router.patch('/:id', optionalProtect, updateSession); // Enforces owner / editor / reviewer / viewer roles
router.delete('/:id', protect, deleteSession);

// Version management
router.get('/:id/versions', protect, getVersions);
router.post('/:id/versions', protect, createVersion);

module.exports = router;
