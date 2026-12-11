import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
    ChevronDown, Trash2, Clipboard, Globe, Smartphone,
    Server, Check, AlertTriangle, ArrowRight,
    Layers, Shield, GitBranch, RefreshCw, FileText, CheckCircle2,
    SlidersHorizontal, Sparkles, XCircle, Edit3, ArrowLeft,
    CheckSquare, Square, AlertCircle, Upload, FileCode,
    CornerDownLeft, Info, X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { useHistory } from '../../hooks/useHistory';
import { apiService } from '../../services/apiService';
import { sessionService } from '../../services/sessionService';
import { caseReviewService } from '../../services/caseReviewService';
import { AiGenerationLoader } from '../../components/loading';
import QaCopilotDrawer from '../../components/copilot/QaCopilotDrawer';
import '../../styles/app/WorkspacePage.css';
import '../../styles/app/WorkspacePage.session.css';

const DEPTH_TIERS_FALLBACK = [
    {
        id: 'Essential',
        label: 'Essential',
        description: 'Core happy-path and critical validation scenarios',
        estCountLabel: '~6–8 tests',
        estTimeLabel: '~15s run',
        minCases: 6,
        maxCases: 8,
        defaultCategories: ['functional', 'negative'],
        isRecommended: false
    },
    {
        id: 'Standard',
        label: 'Standard',
        description: 'Functional, negative, and edge case coverage',
        estCountLabel: '~18–24 tests',
        estTimeLabel: '~45s run',
        minCases: 18,
        maxCases: 24,
        defaultCategories: ['functional', 'negative', 'edge'],
        isRecommended: true
    },
    {
        id: 'Comprehensive',
        label: 'Comprehensive',
        description: 'Deep functional, edge, security vectors, and boundary stress',
        estCountLabel: '~40–55 tests',
        estTimeLabel: '~2m run',
        minCases: 40,
        maxCases: 55,
        defaultCategories: ['functional', 'negative', 'edge', 'non_functional', 'security', 'api'],
        isRecommended: false
    }
];

const CANONICAL_CATEGORY_OPTIONS = [
    { key: 'functional', label: 'Functional' },
    { key: 'negative', label: 'Negative' },
    { key: 'edge', label: 'Edge cases' },
    { key: 'non_functional', label: 'Non-functional' },
    { key: 'security', label: 'Security' },
    { key: 'api', label: 'API' }
];

const QUICK_EXAMPLES = [
    {
        title: 'Password Reset Flow',
        reqId: 'REQ-AUTH-001',
        description: 'Users can reset their password using their registered email address. The system sends a single-use token valid for 15 minutes. The link expires after single use, and the system rate limits repeated requests to max 3 per hour.',
        acceptanceCriteria: '1. User receives an email with a secure token within 60 seconds.\n2. Token cannot be reused after successful password reset.\n3. Account lockout occurs after 5 failed attempts with invalid tokens.\n4. Password must meet complexity rules: 8+ chars, 1 uppercase, 1 symbol.',
        additionalContext: 'Target environment: Production & Staging web app. Integrates with SendGrid email delivery API.'
    },
    {
        title: 'User Registration & Email Verification',
        reqId: 'REQ-AUTH-002',
        description: 'New users can register with an email address, password, and full name. System validates email format, enforces password complexity (min 8 chars, 1 uppercase, 1 symbol), sends email verification token, and prevents duplicate registration.',
        acceptanceCriteria: '1. Duplicate email addresses are rejected with friendly error.\n2. Verification link valid for 24 hours.\n3. Unverified users cannot access workspace features.\n4. Verification success redirects user to welcome onboarding.',
        additionalContext: 'GDPR compliance required: consent checkbox for terms and marketing communications.'
    },
    {
        title: 'Login & Session Auth with MFA',
        reqId: 'REQ-AUTH-003',
        description: 'Users can authenticate using email and password with optional MFA. System locks account after 5 consecutive failed attempts, invalidates prior sessions on password change, and supports Remember Me for 30 days.',
        acceptanceCriteria: '1. Successful login issues secure HTTP-only JWT cookie.\n2. Invalid credentials display generic error message to prevent enumeration.\n3. TOTP code verified within 30-second window with clock drift tolerance.\n4. Session invalidates on logout across all active tabs.',
        additionalContext: 'Session timeout after 15 minutes of inactivity on enterprise tier.'
    },
    {
        title: 'Cart & Multi-Step Checkout',
        reqId: 'REQ-CHECK-001',
        description: 'Users can checkout cart items with address validation, coupon code application, shipping method selection, and sales tax calculation. Verifies inventory reservation and emits order confirmation upon successful authorization.',
        acceptanceCriteria: '1. Out of stock items notify user and prevent checkout progression.\n2. Expired or invalid coupon codes display specific inline warnings.\n3. Real-time tax calculation based on destination postal code.\n4. Order confirmation email sent with receipt and summary.',
        additionalContext: 'Supports guest checkout and saved member profiles with address auto-complete.'
    },
    {
        title: 'Credit Card Payment Gateway',
        reqId: 'REQ-PAY-001',
        description: 'Process credit card payments via Stripe gateway with 3D Secure verification. Handle successful charges, card declines (insufficient funds, expired card), network timeouts, and idempotent retry requests with idempotency keys.',
        acceptanceCriteria: '1. Validates card number format via Luhn algorithm client-side.\n2. Card declines return clear, non-technical explanations.\n3. Network timeout triggers idempotent background verification.\n4. Never stores raw CVV or PAN in local storage or database.',
        additionalContext: 'PCI-DSS Level 1 compliance scope. Currency handling in USD, EUR, and GBP.'
    }
];

// Vague words to identify for live ambiguity hints
const VAGUE_WORDS = [
    { word: 'quickly', hint: 'Specify exact latency threshold (e.g. ≤ 200ms)' },
    { word: 'fast', hint: 'Replace with response time target (e.g. < 500ms)' },
    { word: 'secure', hint: 'Specify cryptographic standard or protocol (e.g. AES-256, TLS 1.3)' },
    { word: 'should', hint: 'Use deterministic "must" or explicit conditional logic' },
    { word: 'valid', hint: 'Define exact validation regex, schema, or allowed format' },
    { word: 'user-friendly', hint: 'Specify concrete UI feedback or error handling requirements' },
    { word: 'efficient', hint: 'Replace with throughput or memory ceiling (e.g. ≤ 50MB RAM)' },
    { word: 'normal', hint: 'Define standard operational parameters explicitly' },
    { word: 'appropriate', hint: 'State the exact expected behavior or error response code' },
    { word: 'as expected', hint: 'Provide concrete verification criterion' },
    { word: 'stable', hint: 'Specify uptime or MTBF metric (e.g. 99.99% availability)' },
    { word: 'flexible', hint: 'Enumerate supported input variations and parameters' }
];

const WorkspacePage = () => {
    const { sessionId: routeSessionId } = useParams();
    const navigate = useNavigate();
    const { isAuthenticated, canGenerateAsGuest, incrementGuestUsage } = useAuth();
    const { loadHistory: refreshSidebarHistory } = useHistory();

    // ─── 4-STAGE PIPELINE STATE ───
    // 'requirement' | 'analyze' | 'generating' | 'review'
    const [workflowStage, setWorkflowStage] = useState('requirement');

    // Requirement Specification Fields
    const [requirementTitle, setRequirementTitle] = useState('');
    const [requirementId, setRequirementId] = useState('');
    const [isIdAutoGenerated, setIsIdAutoGenerated] = useState(true);
    const [requirement, setRequirement] = useState('');
    const [acceptanceCriteria, setAcceptanceCriteria] = useState('');
    const [additionalContext, setAdditionalContext] = useState('');

    // Expandable optional sections visibility
    const [showCriteriaField, setShowCriteriaField] = useState(false);
    const [showContextField, setShowContextField] = useState(false);

    // Inline validation error states on blur
    const [titleTouched, setTitleTouched] = useState(false);
    const [descTouched, setDescTouched] = useState(false);

    // Consume User Preferences from SettingsContext
    const { settings: globalSettings } = useSettings();

    // Generation Configuration initialized from global user preferences
    const [settings, setSettings] = useState(() => ({
        type: (globalSettings?.defaultPlatform || 'web').toLowerCase(),
        level: globalSettings?.defaultCoverageDepth || 'Standard',
        language: globalSettings?.language || 'english'
    }));

    // Shared Coverage Depth Tiers loaded from GET /api/v1/config/depth
    const [depthTiers, setDepthTiers] = useState(DEPTH_TIERS_FALLBACK);

    // Test Suite Includes (canonical 6 test types)
    const [selectedCategories, setSelectedCategories] = useState(() => ({
        functional: globalSettings?.defaultTestTypes?.functional ?? true,
        negative: globalSettings?.defaultTestTypes?.negative ?? true,
        edge: globalSettings?.defaultTestTypes?.edge ?? true,
        non_functional: false,
        security: globalSettings?.defaultTestTypes?.security ?? false,
        api: false
    }));

    // Track whether categories were manually customized vs preset default
    const [isCategoriesCustomized, setIsCategoriesCustomized] = useState(false);

    // Suite & Persistence State (nothing stored in DB until generation succeeds)
    const [currentSessionId, setCurrentSessionId] = useState(routeSessionId || null);
    const [sessionStatus, setSessionStatus] = useState(null);
    const [currentVersion, setCurrentVersion] = useState(1);
    const [suiteData, setSuiteData] = useState(null);
    const [isLoadingSession, setIsLoadingSession] = useState(!!routeSessionId);

    // Stage 2: Requirement Analysis & Opt-in Inferred Proposals
    const [analysisData, setAnalysisData] = useState(null);
    const [acceptedInferredIds, setAcceptedInferredIds] = useState([]);
    const [isAnalyzing, setIsAnalyzing] = useState(false);

    // Stage 3: Live SSE Generation Progress
    const [activeGenStage, setActiveGenStage] = useState('analyzing');
    const [confirmedGenStages, setConfirmedGenStages] = useState([]);
    const [genStageDetails, setGenStageDetails] = useState({});

    // Stage 4: Single Review Data Source State
    const [reviewData, setReviewData] = useState(null);
    const [reviewedCases, setReviewedCases] = useState([]);
    const [caseReviewStatus, setCaseReviewStatus] = useState({});
    const [editingCaseId, setEditingCaseId] = useState(null);
    const [editForm, setEditForm] = useState({ title: '', expectedResult: '', steps: [] });
    const [activeReviewFilter, setActiveReviewFilter] = useState('all');
    const [regeneratingCaseId, setRegeneratingCaseId] = useState(null);

    // Generation loading & error states
    const [isGenerating, setIsGenerating] = useState(false);
    const [error, setError] = useState(null);

    // QA Copilot Drawer
    const [isCopilotOpen, setIsCopilotOpen] = useState(false);

    const textareaRef = useRef(null);
    const fileInputRef = useRef(null);
    const abortControllerRef = useRef(null);
    const maxLength = 4000;

    // Load shared coverage depth tiers from backend config endpoint
    useEffect(() => {
        let mounted = true;
        apiService.getDepthConfig().then(res => {
            if (mounted && res?.success && Array.isArray(res.data?.tiers) && res.data.tiers.length > 0) {
                setDepthTiers(res.data.tiers);
            }
        }).catch(() => {});
        return () => { mounted = false; };
    }, []);

    // Teardown abort controller
    useEffect(() => {
        return () => {
            if (abortControllerRef.current) {
                abortControllerRef.current.abort();
                abortControllerRef.current = null;
            }
        };
    }, []);

    // Warn before leaving during active generation
    useEffect(() => {
        const handleBeforeUnload = (e) => {
            if (isGenerating) {
                e.preventDefault();
                e.returnValue = '';
            }
        };
        window.addEventListener('beforeunload', handleBeforeUnload);
        return () => window.removeEventListener('beforeunload', handleBeforeUnload);
    }, [isGenerating]);

    // Auto-derive Requirement ID if not manually edited
    useEffect(() => {
        if (isIdAutoGenerated) {
            if (requirementTitle.trim()) {
                const clean = requirementTitle.trim().replace(/[^a-zA-Z0-9\s]/g, '');
                const words = clean.split(/\s+/).filter(Boolean).slice(0, 2);
                const prefix = words.map(w => w.slice(0, 4).toUpperCase()).join('_');
                setRequirementId(`REQ_${prefix || 'SUITE'}_001`);
            } else if (requirement.trim().length >= 15) {
                setRequirementId('REQ_SUITE_001');
            }
        }
    }, [requirementTitle, requirement, isIdAutoGenerated]);

    // Auto-update coverage depth & categories alignment from shared depth config
    const handleCoverageDepthChange = (depth) => {
        setSettings(prev => ({ ...prev, level: depth }));
        setIsCategoriesCustomized(false);
        const tier = depthTiers.find(t => t.id === depth);
        const defaults = new Set(tier?.defaultCategories || ['functional', 'negative', 'edge']);
        setSelectedCategories({
            functional: defaults.has('functional'),
            negative: defaults.has('negative'),
            edge: defaults.has('edge'),
            non_functional: defaults.has('non_functional'),
            security: defaults.has('security'),
            api: defaults.has('api')
        });
    };

    // Toggle individual category
    const handleCategoryToggle = (catKey) => {
        setSelectedCategories(prev => {
            const next = { ...prev, [catKey]: !prev[catKey] };
            setIsCategoriesCustomized(true);
            return next;
        });
    };

    const hydrateReviewFromServer = useCallback(async (targetSuiteId, fallbackPayload = null) => {
        if (!targetSuiteId) return;
        try {
            const reviewRes = await caseReviewService.getSuiteReview(targetSuiteId);
            const payload = reviewRes?.data || reviewRes;
            if (payload && Array.isArray(payload.cases)) {
                setReviewData(payload);
                setReviewedCases(payload.cases);
                const statusMap = {};
                payload.cases.forEach(c => {
                    const appr = String(c.approval_status || c.approvalStatus || 'pending').toLowerCase();
                    statusMap[c.id] = appr === 'approved' ? 'approved' : appr === 'rejected' ? 'rejected' : 'pending';
                });
                setCaseReviewStatus(statusMap);
                return payload;
            }
        } catch {
            // Fall back to generation response only if review fetch fails
        }
        if (fallbackPayload) {
            const fallbackCases = [
                ...(fallbackPayload.testCases || []),
                ...(fallbackPayload.functional || []),
                ...(fallbackPayload.negative || []),
                ...(fallbackPayload.edge || []),
                ...(fallbackPayload.nonFunctional || []),
                ...(fallbackPayload.security || []),
                ...(fallbackPayload.apiChecklist || fallbackPayload.api || [])
            ];
            const deduped = Array.from(new Map(fallbackCases.map(c => [c.id, c])).values());
            setReviewedCases(deduped);
            const statusMap = {};
            deduped.forEach(c => { statusMap[c.id] = 'pending'; });
            setCaseReviewStatus(statusMap);
        }
        return null;
    }, []);

    // Load existing committed suite by routeSessionId (never restore drafts)
    useEffect(() => {
        if (!routeSessionId) {
            setCurrentSessionId(null);
            setSessionStatus(null);
            setSuiteData(null);
            setReviewData(null);
            setIsLoadingSession(false);
            return;
        }

        const fetchSession = async () => {
            setIsLoadingSession(true);
            setError(null);
            try {
                const res = await sessionService.get(routeSessionId);
                if (res.success && res.data) {
                    const session = res.data;
                    const resolvedId = session.id || session._id || routeSessionId;
                    setCurrentSessionId(resolvedId);
                    setRequirementTitle(session.title === 'Untitled Session' ? '' : (session.title || ''));
                    setSessionStatus(session.status || 'active');
                    setCurrentVersion(session.currentVersion || 1);
                    setRequirement(session.requirement || '');
                    setSettings({
                        type: session.context || 'web',
                        level: session.depth || 'Standard',
                        language: 'english'
                    });
                    setSuiteData(session.suiteData || null);

                    const isExplicitEdit = new URLSearchParams(window.location.search).get('edit') === 'true';
                    if (!isExplicitEdit) {
                        await hydrateReviewFromServer(resolvedId, session.suiteData);
                        setWorkflowStage('review');
                    }
                }
            } catch (err) {
                console.error('Failed to load test suite:', err);
                setError('Could not load test suite. It may have been deleted.');
            } finally {
                setIsLoadingSession(false);
            }
        };

        fetchSession();
    }, [routeSessionId, hydrateReviewFromServer]);

    // Quick Examples Selection
    const handleSelectExample = (example) => {
        setRequirementTitle(example.title);
        setRequirementId((example.reqId || 'REQ_AUTH_001').replace(/-/g, '_'));
        setIsIdAutoGenerated(false);
        setRequirement(example.description);
        if (example.acceptanceCriteria) {
            setAcceptanceCriteria(example.acceptanceCriteria);
            setShowCriteriaField(true);
        }
        if (example.additionalContext) {
            setAdditionalContext(example.additionalContext);
            setShowContextField(true);
        }
        if (textareaRef.current) textareaRef.current.focus();
    };

    // Paste from clipboard
    const handlePaste = async () => {
        try {
            const text = await navigator.clipboard.readText();
            if (text) {
                setRequirement((prev) => (prev ? prev + '\n' + text : text).slice(0, maxLength));
                if (textareaRef.current) textareaRef.current.focus();
            }
        } catch (err) {
            console.error('Paste failed:', err);
        }
    };

    // File Upload Handler (PDF/DOCX/TXT)
    const handleFileUpload = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            const content = event.target?.result;
            if (typeof content === 'string') {
                setRequirement((prev) => (prev ? prev + '\n' + content : content).slice(0, maxLength));
                if (!requirementTitle) {
                    const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
                    setRequirementTitle(cleanName);
                }
                if (textareaRef.current) textareaRef.current.focus();
            }
        };
        reader.readAsText(file);
    };

    // Import from Jira template
    const handleJiraImport = () => {
        const jiraTemplate = `JIRA-142: Password Recovery Rate Limiting & Auth Audit\n\nUser Story:\nAs a registered user, I want to securely recover my password using a single-use token sent to my verified email address, so that unauthorized attackers cannot enumerate accounts or hijack my session.\n\nAcceptance Criteria:\n1. Timing delta across valid vs non-existent email recovery ≤ 120ms.\n2. Single-use token expires strictly after 900 seconds (15 minutes).\n3. Throttle requests to max 5 attempts/hour per client IP and account ID.`;
        setRequirementTitle('JIRA-142: Password Recovery Rate Limiting');
        setRequirementId('JIRA-142');
        setIsIdAutoGenerated(false);
        setRequirement(jiraTemplate);
        setAcceptanceCriteria('1. Token TTL 900s.\n2. Constant time response ≤ 120ms.\n3. Rate limiting max 5/hr.');
        setShowCriteriaField(true);
        if (textareaRef.current) textareaRef.current.focus();
    };

    // ─── STAGE 2: ANALYZE REQUIREMENT ───
    const handleAnalyze = useCallback(async () => {
        if (!requirement.trim() || requirement.trim().length < 15) {
            textareaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            textareaRef.current?.focus({ preventScroll: true });
            return;
        }
        setIsAnalyzing(true);
        setError(null);

        try {
            const res = await apiService.analyzeRequirement({
                requirement,
                acceptanceCriteria,
                additionalContext,
                appType: settings.type,
                detailLevel: settings.level === 'Essential' ? 'basic' : settings.level === 'Comprehensive' ? 'detailed' : 'medium'
            });

            if (res.success && res.data) {
                setAnalysisData(res.data);
                setAcceptedInferredIds([]);
                if (!requirementTitle && res.data.feature) {
                    setRequirementTitle(res.data.feature);
                }
                setWorkflowStage('analyze');
            } else {
                throw new Error(res.message || 'Requirement analysis failed.');
            }
        } catch (err) {
            setError(err.message || 'Analysis could not be performed. Please verify your requirement.');
        } finally {
            setIsAnalyzing(false);
        }
    }, [requirement, acceptanceCriteria, additionalContext, settings, requirementTitle]);

    // ─── STAGE 3: GENERATE TEST SUITE (SINGLE TRANSACTION + SSE PROGRESS) ───
    const handleGenerate = async () => {
        if (!requirement.trim() || isGenerating || requirement.trim().length < 15) return;

        if (!isAuthenticated) {
            if (!canGenerateAsGuest()) {
                navigate('/login');
                return;
            }
            incrementGuestUsage();
        }

        setActiveGenStage('analyzing');
        setConfirmedGenStages([]);
        setGenStageDetails({});
        setWorkflowStage('generating');
        setIsGenerating(true);
        setError(null);
        abortControllerRef.current = new AbortController();

        const stageOrder = ['analyzing', 'scenarios', 'edge_cases', 'mapping', 'repair', 'saving'];

        try {
            const resolvedTitle = requirementTitle.trim() ||
                (analysisData?.feature) ||
                requirement.split(/[.!?\n]/)[0].trim().slice(0, 45) ||
                'Generated Suite';

            const enabledCategoriesList = Object.keys(selectedCategories).filter(k => selectedCategories[k]);

            const genIdempotencyKey = `gen_idem_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
            const result = await apiService.generateTestSuite(requirement, {
                idempotencyKey: genIdempotencyKey,
                title: resolvedTitle,
                ...settings,
                requirementId: requirementId || undefined,
                acceptanceCriteria: acceptanceCriteria || undefined,
                additionalContext: additionalContext || undefined,
                selectedCategories: enabledCategoriesList,
                acceptedInferredIds,
                signal: abortControllerRef.current.signal,
                onStage: (evt) => {
                    if (!evt?.stage) return;
                    const idx = stageOrder.indexOf(evt.stage);
                    if (idx >= 0) {
                        setActiveGenStage(evt.stage);
                        setConfirmedGenStages(stageOrder.slice(0, idx));
                    }
                    setGenStageDetails(prev => ({ ...prev, [evt.stage]: evt }));
                }
            });

            const targetSuiteId = result.testSuiteId || result.sessionId || currentSessionId;
            if (targetSuiteId) {
                setCurrentSessionId(targetSuiteId);
            }
            setSessionStatus('active');
            setSuiteData(result);
            setConfirmedGenStages(stageOrder);

            await hydrateReviewFromServer(targetSuiteId, result);
            refreshSidebarHistory().catch(() => {});

            setIsGenerating(false);
            setWorkflowStage('review');
        } catch (err) {
            if (err.name === 'AbortError' || err.message?.includes('aborted')) {
                setIsGenerating(false);
                setWorkflowStage('requirement');
                return;
            }
            console.error('Generation error:', err);
            const userSafeMsg = err.message?.includes('QUOTA_LIMIT')
                ? 'AI service is temporarily busy. Please wait a moment and try again.'
                : err.message || 'Test suite generation failed. Please check your requirement and try again.';
            setError(userSafeMsg);
            setIsGenerating(false);
            setWorkflowStage('requirement');
        } finally {
            abortControllerRef.current = null;
        }
    };

    const handleCancelGenerate = useCallback(() => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
            abortControllerRef.current = null;
        }
        setIsGenerating(false);
        setWorkflowStage('requirement');
        setError(null);
    }, []);

    // Keyboard Shortcuts: Ctrl/Cmd + Enter to analyze; Ctrl/Cmd + K to focus
    useEffect(() => {
        const handleKeyDown = (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                if (workflowStage === 'requirement' && !isAnalyzing) {
                    if (!requirement.trim() || requirement.trim().length < 15) {
                        textareaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                        textareaRef.current?.focus({ preventScroll: true });
                        return;
                    }
                    handleAnalyze();
                }
            }
            if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
                e.preventDefault();
                if (textareaRef.current) {
                    textareaRef.current.focus();
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [workflowStage, requirement, isAnalyzing, handleAnalyze]);

    // ─── STAGE 4: REVIEW ACTIONS ───
    const handleCaseStatusToggle = async (caseId, targetAction) => {
        const current = caseReviewStatus[caseId] || 'pending';
        const tc = reviewedCases.find(c => c.id === caseId);
        const version = tc?.version ?? 1;
        const isToggleReset = (current === 'approved' && targetAction === 'approved') || (current === 'rejected' && targetAction === 'rejected');

        // Optimistic update
        setCaseReviewStatus(prev => ({
            ...prev,
            [caseId]: isToggleReset ? 'pending' : targetAction
        }));

        if (!currentSessionId) return;
        try {
            if (isToggleReset) {
                await caseReviewService.resetApproval(caseId, version);
            } else if (targetAction === 'approved') {
                await caseReviewService.approveCase(caseId, version);
            } else if (targetAction === 'rejected') {
                const reason = window.prompt('Reason for rejecting this test case (5–500 characters):', 'Scenario does not match requirement criteria.');
                if (!reason || reason.trim().length < 5) {
                    setCaseReviewStatus(prev => ({ ...prev, [caseId]: current }));
                    return;
                }
                await caseReviewService.rejectCase(caseId, version, reason);
            }
            await hydrateReviewFromServer(currentSessionId);
        } catch (err) {
            setCaseReviewStatus(prev => ({ ...prev, [caseId]: current }));
            setError(err.message || 'Failed to update case approval status.');
        }
    };

    const handleApproveAll = async () => {
        const pendingIds = reviewedCases
            .filter(c => (caseReviewStatus[c.id] || 'pending') === 'pending')
            .map(c => c.id);
        if (pendingIds.length === 0) return;

        if (currentSessionId) {
            try {
                await caseReviewService.approveRemaining(currentSessionId, {
                    caseIds: pendingIds,
                    expectedCount: pendingIds.length
                });
                await hydrateReviewFromServer(currentSessionId);
                return;
            } catch (err) {
                setError(err.message || 'Failed to approve remaining test cases.');
            }
        }
        const next = { ...caseReviewStatus };
        pendingIds.forEach(cid => { next[cid] = 'approved'; });
        setCaseReviewStatus(next);
    };

    const handleStartEditCase = (tc) => {
        setEditingCaseId(tc.id);
        setEditForm({
            title: tc.title || '',
            expectedResult: tc.expectedResult || '',
            steps: Array.isArray(tc.steps) ? [...tc.steps] : []
        });
    };

    const handleSaveEditCase = async (caseId) => {
        const tc = reviewedCases.find(c => c.id === caseId);
        setReviewedCases(prev => prev.map(c => {
            if (c.id === caseId) {
                return {
                    ...c,
                    title: editForm.title,
                    expectedResult: editForm.expectedResult,
                    steps: editForm.steps
                };
            }
            return c;
        }));
        setEditingCaseId(null);

        if (currentSessionId) {
            try {
                await caseReviewService.updateCase(caseId, {
                    title: editForm.title,
                    expectedResult: editForm.expectedResult,
                    steps: editForm.steps
                }, { version: tc?.version ?? 1 });
                await hydrateReviewFromServer(currentSessionId);
            } catch (err) {
                setError(err.message || 'Failed to save test case edits.');
            }
        }
    };

    const handleRegenerateCase = async (tc) => {
        setRegeneratingCaseId(tc.id);
        try {
            const res = await apiService.regenerateTestCase({
                requirement,
                testCase: tc,
                category: tc.type || 'functional',
                appType: settings.type
            });

            if (res.success && res.data) {
                const updated = res.data;
                setReviewedCases(prev => prev.map(c => c.id === tc.id ? { ...c, ...updated } : c));
                setCaseReviewStatus(prev => ({ ...prev, [tc.id]: 'pending' }));
            }
        } catch (err) {
            setError(`Failed to regenerate case: ${err.message}`);
        } finally {
            setRegeneratingCaseId(null);
        }
    };

    const handleOpenTestSuite = () => {
        const targetSuiteId = suiteData?.testSuiteId || suiteData?.sessionId || currentSessionId;
        if (!targetSuiteId) return;
        navigate(`/app/test-suites/${targetSuiteId}`);
    };

    // Live Ambiguity Detection in Description
    const detectedAmbiguities = useMemo(() => {
        if (!requirement.trim()) return [];
        const lower = requirement.toLowerCase();
        const found = [];
        VAGUE_WORDS.forEach(({ word, hint }) => {
            const regex = new RegExp(`\\b${word}\\b`, 'i');
            if (regex.test(lower)) {
                found.push({ word, hint });
            }
        });
        return found;
    }, [requirement]);

    // Validation metrics
    const charCount = requirement.length;
    const isInputValid = requirement.trim().length >= 15;
    const isTitleValid = !titleTouched || requirementTitle.trim().length >= 3;
    const isDescValid = !descTouched || isInputValid;

    // Disabled reason text
    const disabledReason = useMemo(() => {
        if (!requirement.trim()) return 'Enter requirement description to analyze';
        if (requirement.trim().length < 15) {
            return `Minimum 15 characters required (${requirement.trim().length}/15)`;
        }
        return null;
    }, [requirement]);

    // Count of active test types
    const activeCategoriesCount = useMemo(() => {
        return Object.values(selectedCategories).filter(Boolean).length;
    }, [selectedCategories]);

    // Filtered review cases (respects all canonical types)
    const displayedReviewCases = useMemo(() => {
        if (activeReviewFilter === 'all') return reviewedCases;
        if (activeReviewFilter === 'approved') return reviewedCases.filter(c => caseReviewStatus[c.id] === 'approved');
        if (activeReviewFilter === 'rejected') return reviewedCases.filter(c => caseReviewStatus[c.id] === 'rejected');
        if (activeReviewFilter === 'pending') return reviewedCases.filter(c => caseReviewStatus[c.id] === 'pending' || !caseReviewStatus[c.id]);
        return reviewedCases.filter(c => String(c.type || '').toLowerCase().replace(/[\s-]+/g, '_').includes(activeReviewFilter.toLowerCase()));
    }, [reviewedCases, activeReviewFilter, caseReviewStatus]);

    const reviewMetrics = useMemo(() => {
        const srv = reviewData?.metrics;
        if (srv) {
            return {
                total: srv.totalCount ?? srv.total ?? reviewedCases.length,
                approved: srv.approvedCount ?? srv.approved ?? 0,
                rejected: srv.rejectedCount ?? srv.rejected ?? 0,
                pending: srv.pendingCount ?? srv.pending ?? 0,
                linkedPct: srv.linkedPct ?? 0,
                uncoveredCount: srv.uncoveredCount ?? srv.uncovered ?? 0
            };
        }
        const total = reviewedCases.length;
        const approved = reviewedCases.filter(c => caseReviewStatus[c.id] === 'approved').length;
        const rejected = reviewedCases.filter(c => caseReviewStatus[c.id] === 'rejected').length;
        const pending = total - (approved + rejected);
        return { total, approved, rejected, pending, linkedPct: 0, uncoveredCount: 0 };
    }, [reviewedCases, caseReviewStatus, reviewData]);

    return (
        <div className="app-workspace-container">
            {/* ─── 1. PAGE HEADER ─── */}
            <header className="app-workspace-header">
                <div className="app-workspace-header__title-row">
                    <h1 className="app-workspace-header__title">Create a test suite</h1>
                    {sessionStatus && (
                        <span className="app-workspace-status-tag">{sessionStatus === 'active' ? 'Saved' : sessionStatus}</span>
                    )}
                    {currentVersion > 1 && (
                        <span className="app-workspace-version-tag">v{currentVersion}</span>
                    )}
                </div>
            </header>

            {/* ─── STICKY WORKFLOW STEPPER (MIN 14PX CHIPS, DONE/CURRENT/UPCOMING) ─── */}
            <nav className="app-workspace-workflow-stepper-wrap" aria-label="Workflow progress stepper">
                <div className="app-workspace-workflow-stepper">
                    {/* Stage 1: Requirement */}
                    <button
                        type="button"
                        className={`app-workspace-step-chip ${workflowStage === 'requirement' ? 'is-current' : 'is-done'}`}
                        onClick={() => { if (!isGenerating) setWorkflowStage('requirement'); }}
                        disabled={isGenerating}
                        aria-current={workflowStage === 'requirement' ? 'step' : undefined}
                    >
                        <div className="app-workspace-step-indicator">
                            {workflowStage !== 'requirement' ? (
                                <Check size={12} strokeWidth={3} />
                            ) : (
                                <span className="app-workspace-step-dot" />
                            )}
                        </div>
                        <span className="app-workspace-step-label">
                            <span className="step-num">01 </span>Requirement
                        </span>
                    </button>

                    <span className="app-workspace-step-divider">/</span>

                    {/* Stage 2: Analyze */}
                    <button
                        type="button"
                        className={`app-workspace-step-chip ${workflowStage === 'analyze' ? 'is-current' : analysisData ? 'is-done' : 'is-upcoming'}`}
                        onClick={() => { if (analysisData && !isGenerating) setWorkflowStage('analyze'); }}
                        disabled={!analysisData || isGenerating}
                        aria-current={workflowStage === 'analyze' ? 'step' : undefined}
                    >
                        <div className="app-workspace-step-indicator">
                            {analysisData && workflowStage !== 'analyze' ? (
                                <Check size={12} strokeWidth={3} />
                            ) : (
                                <span className="app-workspace-step-dot" />
                            )}
                        </div>
                        <span className="app-workspace-step-label">
                            <span className="step-num">02 </span>Analyze
                        </span>
                    </button>

                    <span className="app-workspace-step-divider">/</span>

                    {/* Stage 3: Generate */}
                    <button
                        type="button"
                        className={`app-workspace-step-chip ${workflowStage === 'generating' ? 'is-current' : suiteData ? 'is-done' : 'is-upcoming'}`}
                        disabled={true}
                        aria-current={workflowStage === 'generating' ? 'step' : undefined}
                    >
                        <div className="app-workspace-step-indicator">
                            {suiteData && workflowStage !== 'generating' ? (
                                <Check size={12} strokeWidth={3} />
                            ) : (
                                <span className="app-workspace-step-dot" />
                            )}
                        </div>
                        <span className="app-workspace-step-label">
                            <span className="step-num">03 </span>Generate
                        </span>
                    </button>

                    <span className="app-workspace-step-divider">/</span>

                    {/* Stage 4: Review */}
                    <button
                        type="button"
                        className={`app-workspace-step-chip ${workflowStage === 'review' ? 'is-current' : reviewedCases.length > 0 ? 'is-done' : 'is-upcoming'}`}
                        onClick={() => { if (reviewedCases.length > 0 && !isGenerating) setWorkflowStage('review'); }}
                        disabled={reviewedCases.length === 0 || isGenerating}
                        aria-current={workflowStage === 'review' ? 'step' : undefined}
                    >
                        <div className="app-workspace-step-indicator">
                            <span className="app-workspace-step-dot" />
                        </div>
                        <span className="app-workspace-step-label">
                            <span className="step-num">04 </span>Review
                        </span>
                    </button>
                </div>
            </nav>

            {/* Error Banner with Retry */}
            {error && (
                <div className="app-workspace-error-banner" role="alert">
                    <div className="app-workspace-error-content">
                        <AlertTriangle size={16} className="app-workspace-error-icon" />
                        <div>
                            <div className="app-workspace-error-title">Action could not be completed</div>
                            <div className="app-workspace-error-msg">{error}</div>
                        </div>
                    </div>
                    <div className="app-workspace-error-actions">
                        <button type="button" onClick={handleGenerate} className="app-workspace-btn-retry">
                            <RefreshCw size={13} />
                            <span>Retry</span>
                        </button>
                        <button type="button" onClick={() => setError(null)} className="app-workspace-btn-dismiss">
                            Dismiss
                        </button>
                    </div>
                </div>
            )}

            {/* ─── STAGE 3: REAL SSE GENERATION EXPERIENCE ─── */}
            {workflowStage === 'generating' && (
                <div style={{ margin: '1.5rem 0' }}>
                    <AiGenerationLoader
                        requirement={requirement}
                        title={requirementTitle}
                        settings={settings}
                        activeStage={activeGenStage}
                        confirmedStages={confirmedGenStages}
                        stageDetails={genStageDetails}
                        error={error}
                        onRetry={handleGenerate}
                        onCancel={handleCancelGenerate}
                    />
                </div>
            )}

            {/* ─── STAGE 2: REQUIREMENT ANALYSIS VIEW ─── */}
            {workflowStage === 'analyze' && analysisData && (
                <div className="app-workspace-analysis-panel">
                    <div className="app-workspace-analysis-header">
                        <div className="app-workspace-analysis-title">
                            <Sparkles size={16} color="#FFFFFF" />
                            <span>Requirement analysis: {analysisData.feature}</span>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{ fontSize: '0.78rem', color: 'rgba(255, 255, 255, 0.72)' }}>Ambiguity rating:</span>
                            <span className="app-workspace-ambiguity-badge">
                                {analysisData.ambiguityAnalysis?.level || 'Low'} ambiguity
                            </span>
                        </div>
                    </div>

                    <div className="app-workspace-analysis-grid">
                        {/* Extracted Requirements & Direct Source Quotes */}
                        <div className="app-workspace-analysis-card">
                            <span className="app-workspace-analysis-card-title">
                                <Check size={14} color="#FFFFFF" /> Extracted requirements ({analysisData.extractedRequirements?.length || analysisData.businessRules?.length || 0})
                            </span>
                            <ul className="app-workspace-analysis-list">
                                {Array.isArray(analysisData.extractedRequirements) && analysisData.extractedRequirements.length > 0
                                    ? analysisData.extractedRequirements.map((item, idx) => (
                                        <li key={item.id || idx}>
                                            <strong>{item.reqKey || item.title}:</strong> {item.description || item.title}
                                            {item.sourceQuote && (
                                                <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.6)', marginTop: '2px' }}>
                                                    Quote: &ldquo;{item.sourceQuote}&rdquo;
                                                </div>
                                            )}
                                        </li>
                                    ))
                                    : (analysisData.businessRules || []).map((rule, idx) => (
                                        <li key={idx}>{rule}</li>
                                    ))}
                            </ul>
                        </div>

                        {/* Opt-in Inferred Proposals */}
                        <div className="app-workspace-analysis-card">
                            <span className="app-workspace-analysis-card-title">
                                <Info size={14} color="#FFFFFF" /> Suggested inferred requirements (opt-in: {acceptedInferredIds.length}/{analysisData.inferredProposals?.length || 0})
                            </span>
                            {Array.isArray(analysisData.inferredProposals) && analysisData.inferredProposals.length > 0 ? (
                                <ul className="app-workspace-analysis-list" style={{ listStyle: 'none', paddingLeft: 0 }}>
                                    {analysisData.inferredProposals.map((prop) => {
                                        const pid = prop.id || prop.reqKey || prop.title;
                                        const isChecked = acceptedInferredIds.includes(pid);
                                        return (
                                            <li key={pid} style={{ marginBottom: '8px' }}>
                                                <label style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', cursor: 'pointer' }}>
                                                    <input
                                                        type="checkbox"
                                                        checked={isChecked}
                                                        onChange={() => {
                                                            setAcceptedInferredIds(prev =>
                                                                prev.includes(pid) ? prev.filter(x => x !== pid) : [...prev, pid]
                                                            );
                                                        }}
                                                    />
                                                    <span>
                                                        <strong>Inferred:</strong> {prop.title || prop.description}
                                                    </span>
                                                </label>
                                            </li>
                                        );
                                    })}
                                </ul>
                            ) : (
                                <p style={{ fontSize: '0.8rem', color: 'rgba(255, 255, 255, 0.72)', margin: 0 }}>
                                    No unstated inferred requirements proposed.
                                </p>
                            )}
                        </div>

                        {/* Ambiguities & Missing Info */}
                        <div className="app-workspace-analysis-card">
                            <span className="app-workspace-analysis-card-title">
                                <AlertTriangle size={14} color="#FFFFFF" /> Ambiguities &amp; unstated conditions ({analysisData.ambiguities?.length || 0})
                            </span>
                            {analysisData.ambiguities?.length > 0 ? (
                                <ul className="app-workspace-analysis-list">
                                    {analysisData.ambiguities.map((amb, idx) => (
                                        <li key={idx}>{amb}</li>
                                    ))}
                                </ul>
                            ) : (
                                <p style={{ fontSize: '0.8rem', color: 'rgba(255, 255, 255, 0.72)', margin: 0 }}>
                                    No critical ambiguities detected.
                                </p>
                            )}
                        </div>

                        {/* Planned Scope (from shared depth config) */}
                        <div className="app-workspace-analysis-card">
                            <span className="app-workspace-analysis-card-title">
                                <Layers size={14} color="#FFFFFF" /> Target suite scope
                            </span>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.82rem', color: 'rgba(255, 255, 255, 0.72)' }}>
                                <div>Platform: <strong style={{ color: '#FFFFFF', textTransform: 'capitalize' }}>{settings.type}</strong></div>
                                <div>
                                    Depth tier: <strong style={{ color: '#FFFFFF' }}>{settings.level}</strong>{' '}
                                    ({analysisData.scopeSummary?.estCountLabel || depthTiers.find(t => t.id === settings.level)?.estCountLabel || '~18–24 tests'})
                                </div>
                                <div>Active categories: <strong style={{ color: '#FFFFFF' }}>{Object.keys(selectedCategories).filter(k => selectedCategories[k]).join(', ')}</strong></div>
                            </div>
                        </div>
                    </div>

                    <div className="app-workspace-analysis-actions">
                        <button
                            type="button"
                            className="app-workspace-btn-action"
                            onClick={() => setWorkflowStage('requirement')}
                        >
                            <ArrowLeft size={13} />
                            <span>Refine requirement</span>
                        </button>

                        <button
                            type="button"
                            className="app-workspace-primary-btn"
                            style={{ width: 'auto', padding: '0.65rem 1.5rem' }}
                            onClick={handleGenerate}
                        >
                            <span>Proceed to generate suite →</span>
                        </button>
                    </div>
                </div>
            )}

            {/* ─── STAGE 4: DEDICATED TEST CASE REVIEW EXPERIENCE ─── */}
            {workflowStage === 'review' && (
                <div className="app-workspace-review-panel">
                    <div className="app-workspace-review-top-bar">
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <CheckCircle2 size={16} color="#FFFFFF" />
                                <strong style={{ fontSize: '1.05rem', color: '#FFFFFF' }}>
                                    {suiteData?.testSuiteName || suiteData?.feature || requirementTitle || 'Generated Test Suite'}
                                </strong>
                            </div>
                            <span style={{ fontSize: '0.8rem', color: 'rgba(255, 255, 255, 0.72)' }}>
                                Review generated test cases before finalizing. Approve, reject, edit, or regenerate individual test cases.
                            </span>
                        </div>

                        <div className="app-workspace-review-stats">
                            <span className="app-workspace-review-stat-pill">Total: <strong>{reviewMetrics.total}</strong></span>
                            <span className="app-workspace-review-stat-pill">Approved: <strong>{reviewMetrics.approved}</strong></span>
                            <span className="app-workspace-review-stat-pill">Rejected: <strong>{reviewMetrics.rejected}</strong></span>
                            <span className="app-workspace-review-stat-pill">Pending: <strong>{reviewMetrics.pending}</strong></span>
                            <span className="app-workspace-review-stat-pill">Linked: <strong>{reviewMetrics.linkedPct}%</strong></span>
                        </div>
                    </div>

                    {Array.isArray(reviewData?.coverageReport?.uncovered) && reviewData.coverageReport.uncovered.length > 0 && (
                        <div className="app-workspace-error-banner" role="alert" style={{ marginBottom: '12px' }}>
                            <AlertTriangle size={16} />
                            <span>
                                <strong>{reviewData.coverageReport.uncovered.length} requirement(s) / acceptance criteria have no linked test cases:</strong>{' '}
                                {reviewData.coverageReport.uncovered.map(u => `${u.reqKey} (${u.title})`).join(', ')}
                            </span>
                        </div>
                    )}

                    {/* Filter Tabs (all canonical types) */}
                    <div className="app-workspace-review-filters">
                        {[
                            { id: 'all', label: `All (${reviewedCases.length})` },
                            { id: 'functional', label: 'Functional' },
                            { id: 'negative', label: 'Negative' },
                            { id: 'edge', label: 'Edge cases' },
                            { id: 'non_functional', label: 'Non-functional' },
                            { id: 'security', label: 'Security' },
                            { id: 'api', label: 'API' },
                            { id: 'approved', label: `Approved (${reviewMetrics.approved})` },
                            { id: 'pending', label: `Pending (${reviewMetrics.pending})` },
                            { id: 'rejected', label: `Rejected (${reviewMetrics.rejected})` }
                        ].map(tab => (
                            <button
                                key={tab.id}
                                type="button"
                                className={`app-workspace-filter-btn ${activeReviewFilter === tab.id ? 'is-active' : ''}`}
                                onClick={() => setActiveReviewFilter(tab.id)}
                            >
                                {tab.label}
                            </button>
                        ))}

                        <div style={{ marginLeft: 'auto' }}>
                            <button
                                type="button"
                                className="app-workspace-btn-action"
                                onClick={handleApproveAll}
                                title="Mark all pending test cases as approved"
                            >
                                <Check size={13} color="#FFFFFF" />
                                <span>Approve all</span>
                            </button>
                        </div>
                    </div>

                    {/* Generated Test Case Cards */}
                    <div className="app-workspace-cases-list">
                        {displayedReviewCases.map((tc, idx) => {
                            const isApproved = caseReviewStatus[tc.id] === 'approved';
                            const isRejected = caseReviewStatus[tc.id] === 'rejected';
                            const isEditing = editingCaseId === tc.id;
                            const isRegenerating = regeneratingCaseId === tc.id;

                            return (
                                <div
                                    key={tc.id || idx}
                                    className={`app-workspace-case-review-card ${isApproved ? 'approved' : ''} ${isRejected ? 'rejected' : ''}`}
                                >
                                    <div className="app-workspace-case-card-header">
                                        <div className="app-workspace-case-title-area">
                                            <div className="app-workspace-case-badges">
                                                <span className="app-workspace-case-id">{tc.id}</span>
                                                <span className="app-workspace-case-type-badge">
                                                    {tc.type || 'Functional'}
                                                </span>
                                                <span className={`app-workspace-priority-badge ${tc.priority === 'High' || tc.priority === 'P0' ? 'is-high' : 'is-normal'}`}>
                                                    {tc.priority || 'Medium'}
                                                </span>
                                                {tc.requirementId && (
                                                    <span className="app-workspace-case-req-tag">
                                                        {tc.requirementId}
                                                    </span>
                                                )}
                                            </div>

                                            {isEditing ? (
                                                <input
                                                    type="text"
                                                    value={editForm.title}
                                                    onChange={e => setEditForm({ ...editForm, title: e.target.value })}
                                                    className="app-workspace-edit-case-input"
                                                />
                                            ) : (
                                                <strong className="app-workspace-case-heading">
                                                    {tc.title}
                                                </strong>
                                            )}
                                        </div>

                                        {/* Actions: Approve / Reject / Edit / Regenerate */}
                                        <div className="app-workspace-case-actions-group">
                                            <button
                                                type="button"
                                                className={`app-workspace-btn-action approve ${isApproved ? 'is-active' : ''}`}
                                                onClick={() => handleCaseStatusToggle(tc.id, 'approved')}
                                                title="Approve this test case"
                                            >
                                                <Check size={12} />
                                                <span>{isApproved ? 'Approved' : 'Approve'}</span>
                                            </button>

                                            <button
                                                type="button"
                                                className={`app-workspace-btn-action reject ${isRejected ? 'is-active' : ''}`}
                                                onClick={() => handleCaseStatusToggle(tc.id, 'rejected')}
                                                title="Reject this test case"
                                            >
                                                <XCircle size={12} />
                                                <span>{isRejected ? 'Rejected' : 'Reject'}</span>
                                            </button>

                                            {isEditing ? (
                                                <button
                                                    type="button"
                                                    className="app-workspace-btn-action"
                                                    onClick={() => handleSaveEditCase(tc.id)}
                                                    style={{ borderColor: '#7DD3FC', color: '#7DD3FC' }}
                                                >
                                                    <Check size={12} /> Save
                                                </button>
                                            ) : (
                                                <button
                                                    type="button"
                                                    className="app-workspace-btn-action"
                                                    onClick={() => handleStartEditCase(tc)}
                                                    title="Edit test case details"
                                                >
                                                    <Edit3 size={12} /> Edit
                                                </button>
                                            )}

                                            <button
                                                type="button"
                                                className="app-workspace-btn-action"
                                                onClick={() => handleRegenerateCase(tc)}
                                                disabled={isRegenerating}
                                                title="Regenerate this single test case with AI"
                                            >
                                                <RefreshCw size={12} className={isRegenerating ? 'app-workspace-spin' : ''} />
                                                <span>{isRegenerating ? 'Regenerating…' : 'Regenerate'}</span>
                                            </button>
                                        </div>
                                    </div>

                                    {/* Test Steps & Assertions */}
                                    <div className="app-workspace-case-body">
                                        {tc.preconditions && (Array.isArray(tc.preconditions) ? tc.preconditions.length > 0 : Boolean(tc.preconditions)) && (
                                            <div className="app-workspace-case-precond">
                                                <strong>Preconditions:</strong> {Array.isArray(tc.preconditions) ? tc.preconditions.join(', ') : tc.preconditions}
                                            </div>
                                        )}

                                        {Array.isArray(tc.steps) && tc.steps.length > 0 && (
                                            <div className="app-workspace-case-steps">
                                                {tc.steps.map((st, sIdx) => (
                                                    <div key={sIdx} className="app-workspace-case-step-row">
                                                        <span className="app-workspace-step-idx">{sIdx + 1}.</span>
                                                        <span>{typeof st === 'object' ? (st.action || st.step || '') : String(st)}</span>
                                                        {typeof st === 'object' && st.data && (
                                                            <span className="app-workspace-step-expected">Data: <code>{typeof st.data === 'string' ? st.data : JSON.stringify(st.data)}</code></span>
                                                        )}
                                                        {typeof st === 'object' && st.expected && (
                                                            <span className="app-workspace-step-expected">↳ {st.expected}</span>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        <div className="app-workspace-case-expected-footer">
                                            <strong>Expected:</strong> {tc.expectedResult || 'Expected acceptance behavior confirmed.'}
                                        </div>
                                        {tc.rationale && (
                                            <div className="app-workspace-case-expected-footer" style={{ marginTop: '4px', opacity: 0.85 }}>
                                                <strong>Rationale:</strong> {tc.rationale}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Review Actions Footer */}
                    <div className="app-workspace-review-footer">
                        <button
                            type="button"
                            className="app-workspace-btn-action"
                            onClick={() => setWorkflowStage('requirement')}
                        >
                            <ArrowLeft size={13} />
                            <span>Back to requirements</span>
                        </button>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <button
                                type="button"
                                className="app-workspace-btn-action"
                                onClick={handleGenerate}
                                title="Re-run full generation"
                            >
                                <RefreshCw size={13} />
                                <span>Regenerate suite</span>
                            </button>

                            <button
                                type="button"
                                className="app-workspace-primary-btn"
                                style={{ width: 'auto', padding: '0.65rem 1.5rem' }}
                                onClick={handleOpenTestSuite}
                                disabled={!currentSessionId && !suiteData?.testSuiteId}
                            >
                                <span>Open test suite →</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ─── STAGE 1: TWO-COLUMN SPECIFICATION & CONFIGURATION WORKBENCH ─── */}
            {workflowStage === 'requirement' && !isGenerating && (
                <div className="app-workspace-form-wrapper">
                    <div className="app-workspace-2col-layout">
                    {/* LEFT COLUMN: Requirement Specification */}
                    <div className="app-workspace-col-main">
                        <div className="app-workspace-card">
                            <div className="app-workspace-card-header">
                                <span className="app-workspace-card-label">Requirement specification</span>
                            </div>

                            {/* Visible Quick Examples Chip Row */}
                            <div className="app-workspace-quick-examples-bar">
                                <span className="app-workspace-quick-examples-tag">Quick examples:</span>
                                <div className="app-workspace-quick-examples-chips" role="list">
                                    {QUICK_EXAMPLES.map((ex, idx) => (
                                        <button
                                            key={idx}
                                            type="button"
                                            className="app-workspace-example-chip"
                                            onClick={() => handleSelectExample(ex)}
                                            title={ex.description}
                                        >
                                            <span>{ex.title}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Title & Requirement ID (Auto-Generated & Editable) */}
                            <div className="app-workspace-title-row-grid">
                                <div className="app-workspace-field">
                                    <div className="app-workspace-field-row">
                                        <label htmlFor="req-title" className="app-workspace-field-label">
                                            Requirement title <span className="req-required">*</span>
                                        </label>
                                    </div>
                                    <input
                                        id="req-title"
                                        type="text"
                                        className={`app-workspace-title-input ${!isTitleValid ? 'has-error' : ''}`}
                                        value={requirementTitle}
                                        onChange={(e) => setRequirementTitle(e.target.value)}
                                        onBlur={() => setTitleTouched(true)}
                                        placeholder="e.g. Password Reset Flow"
                                        maxLength={120}
                                        aria-required="true"
                                        aria-invalid={!isTitleValid}
                                        aria-describedby={!isTitleValid ? "req-title-error" : undefined}
                                    />
                                    {!isTitleValid && (
                                        <span id="req-title-error" className="app-workspace-inline-error">
                                            Title should be at least 3 characters.
                                        </span>
                                    )}
                                </div>

                                <div className="app-workspace-field">
                                    <div className="app-workspace-field-row">
                                        <label htmlFor="req-id" className="app-workspace-field-label">
                                            Requirement ID
                                        </label>
                                        {isIdAutoGenerated && requirementId && (
                                            <span className="app-workspace-auto-tag">auto</span>
                                        )}
                                    </div>
                                    <input
                                        id="req-id"
                                        type="text"
                                        className="app-workspace-title-input mono"
                                        value={requirementId}
                                        onChange={(e) => {
                                            setRequirementId(e.target.value);
                                            setIsIdAutoGenerated(false);
                                        }}
                                        placeholder="REQ-AUTH-001"
                                        maxLength={30}
                                        title="Identifier linking test cases directly back to specification clauses"
                                    />
                                </div>
                            </div>

                            {/* Main Requirement Description with Paste, Upload, Jira Buttons */}
                            <div className="app-workspace-field">
                                <div className="app-workspace-field-row">
                                    <label htmlFor="req-desc" className="app-workspace-field-label">
                                        Requirement description <span className="req-required">*</span>
                                    </label>

                                    {/* Action Shortcuts Toolbar: Segmented Control */}
                                    <div className="app-workspace-input-toolbar">
                                        <div className="app-workspace-tool-segmented">
                                            <button
                                                type="button"
                                                className="app-workspace-tool-seg-btn"
                                                onClick={handlePaste}
                                                title="Paste text from clipboard"
                                                aria-label="Paste from clipboard"
                                            >
                                                <Clipboard size={12} />
                                                <span>Paste</span>
                                            </button>

                                            <button
                                                type="button"
                                                className="app-workspace-tool-seg-btn"
                                                onClick={() => fileInputRef.current?.click()}
                                                title="Upload requirement file (PDF, DOCX, TXT)"
                                                aria-label="Upload requirement file"
                                            >
                                                <Upload size={12} />
                                                <span>Upload file</span>
                                            </button>
                                            <input
                                                ref={fileInputRef}
                                                type="file"
                                                accept=".txt,.pdf,.docx,.doc,.md"
                                                style={{ display: 'none' }}
                                                onChange={handleFileUpload}
                                            />

                                            <button
                                                type="button"
                                                className="app-workspace-tool-seg-btn"
                                                onClick={handleJiraImport}
                                                title="Import Jira user story template"
                                                aria-label="Import from Jira"
                                            >
                                                <FileCode size={12} />
                                                <span>Import Jira</span>
                                            </button>
                                        </div>

                                        {charCount > 0 && (
                                            <button
                                                type="button"
                                                className="app-workspace-toolbar-clear-btn"
                                                onClick={() => setRequirement('')}
                                                title="Clear requirement text"
                                                aria-label="Clear requirement"
                                            >
                                                <Trash2 size={12} />
                                            </button>
                                        )}
                                    </div>
                                </div>

                                <div className="app-workspace-textarea-wrap">
                                    <textarea
                                        id="req-desc"
                                        ref={textareaRef}
                                        className={`app-workspace-textarea ${!isDescValid ? 'has-error' : ''}`}
                                        value={requirement}
                                        onChange={(e) => setRequirement(e.target.value)}
                                        onBlur={() => setDescTouched(true)}
                                        maxLength={maxLength}
                                        placeholder="Describe the software feature, business logic, acceptance criteria, or API payload (e.g. Users can reset password using registered email...)"
                                        aria-label="Requirement description"
                                        aria-required="true"
                                        aria-invalid={!isDescValid}
                                        aria-describedby={!isDescValid ? "req-desc-error" : undefined}
                                        rows={8}
                                    />
                                    {/* 0 / 3000 counter moved to bottom-right inside textarea wrap */}
                                    <span className="app-workspace-textarea-counter">
                                        {charCount} / {maxLength}
                                    </span>
                                </div>

                                {!isDescValid && (
                                    <span id="req-desc-error" className="app-workspace-inline-error">
                                        Requirement description must be at least 15 characters to synthesize tests.
                                    </span>
                                )}

                                {/* Live Ambiguity Detection Inspector (Monochrome White Wavy Underline) */}
                                {detectedAmbiguities.length > 0 && (
                                    <div className="app-workspace-ambiguity-inspector" role="status">
                                        <div className="app-workspace-ambiguity-inspector-title">
                                            <AlertTriangle size={13} color="#FFFFFF" />
                                            <span>
                                                {detectedAmbiguities.length} {detectedAmbiguities.length === 1 ? 'ambiguity hint' : 'ambiguity hints'} detected in description:
                                            </span>
                                        </div>
                                        <div className="app-workspace-ambiguity-chips">
                                            {detectedAmbiguities.map(({ word, hint }, idx) => (
                                                <div key={idx} className="app-workspace-ambiguity-chip" title={hint}>
                                                    <span className="app-workspace-vague-word">"{word}"</span>
                                                    <span className="app-workspace-vague-arrow">→</span>
                                                    <span className="app-workspace-vague-hint">{hint}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Optional Collapsible Section: Acceptance Criteria */}
                            <div className="app-workspace-collapsible-block">
                                <button
                                    type="button"
                                    className="app-workspace-collapsible-header-btn"
                                    onClick={() => setShowCriteriaField(!showCriteriaField)}
                                    aria-expanded={showCriteriaField}
                                >
                                    <div className="app-workspace-collapsible-title-wrap">
                                        <CheckSquare size={15} color="#FFFFFF" />
                                        <div>
                                            <span className="app-workspace-collapsible-title">Acceptance criteria</span>
                                            <span className="app-workspace-collapsible-hint">Define concrete pass/fail conditions to enforce strict test assertions</span>
                                        </div>
                                    </div>
                                    <ChevronDown
                                        size={14}
                                        style={{
                                            transform: showCriteriaField ? 'rotate(180deg)' : 'none',
                                            transition: 'transform 0.18s ease'
                                        }}
                                    />
                                </button>

                                {showCriteriaField && (
                                    <div className="app-workspace-collapsible-body">
                                        <textarea
                                            id="req-criteria"
                                            className="app-workspace-secondary-textarea"
                                            rows={3}
                                            value={acceptanceCriteria}
                                            onChange={e => setAcceptanceCriteria(e.target.value)}
                                            placeholder="1. Given registered user, When email submitted, Then single-use token sent within 60s.&#10;2. Token expires after 15m or single use."
                                            aria-label="Acceptance criteria"
                                        />
                                    </div>
                                )}
                            </div>

                            {/* Optional Collapsible Section: Additional Context & Constraints */}
                            <div className="app-workspace-collapsible-block">
                                <button
                                    type="button"
                                    className="app-workspace-collapsible-header-btn"
                                    onClick={() => setShowContextField(!showContextField)}
                                    aria-expanded={showContextField}
                                >
                                    <div className="app-workspace-collapsible-title-wrap">
                                        <SlidersHorizontal size={15} color="#FFFFFF" />
                                        <div>
                                            <span className="app-workspace-collapsible-title">Additional context & constraints</span>
                                            <span className="app-workspace-collapsible-hint">Specify technical constraints, target environments, and compliance scope</span>
                                        </div>
                                    </div>
                                    <ChevronDown
                                        size={14}
                                        style={{
                                            transform: showContextField ? 'rotate(180deg)' : 'none',
                                            transition: 'transform 0.18s ease'
                                        }}
                                    />
                                </button>

                                {showContextField && (
                                    <div className="app-workspace-collapsible-body">
                                        <textarea
                                            id="req-context"
                                            className="app-workspace-secondary-textarea"
                                            rows={2}
                                            value={additionalContext}
                                            onChange={e => setAdditionalContext(e.target.value)}
                                            placeholder="e.g. Integrates with SendGrid API, staging environment, PCI-DSS compliance scope, Chromium & Firefox targets."
                                            aria-label="Additional context and technical constraints"
                                        />
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* RIGHT COLUMN: Configuration & Generation Controls */}
                    <div className="app-workspace-col-side">
                        <div className="app-workspace-card">
                            <div className="app-workspace-card-header">
                                <span className="app-workspace-card-label">Generation configuration</span>
                            </div>

                            {/* Target Platform Selector (Strict B&W) */}
                            <div className="app-workspace-field">
                                <label className="app-workspace-field-label">Target platform</label>
                                <div className="app-workspace-segmented" role="radiogroup" aria-label="Target platform">
                                    {[
                                        { id: 'web', label: 'Web', icon: Globe },
                                        { id: 'mobile', label: 'Mobile', icon: Smartphone },
                                        { id: 'api', label: 'API', icon: Server }
                                    ].map(({ id, label, icon: Icon }) => {
                                        const isSelected = settings.type === id;
                                        return (
                                            <button
                                                key={id}
                                                type="button"
                                                className={`app-workspace-seg-btn ${isSelected ? 'is-active' : ''}`}
                                                onClick={() => setSettings({ ...settings, type: id })}
                                                role="radio"
                                                aria-checked={isSelected}
                                            >
                                                <Icon size={14} />
                                                <span>{label}</span>
                                                {isSelected && (
                                                    <div className="app-workspace-check-dot">
                                                        <Check size={10} color="#000000" strokeWidth={3} />
                                                    </div>
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Coverage Depth Cards (Loaded from GET /api/v1/config/depth) */}
                            <div className="app-workspace-field">
                                <div className="app-workspace-field-row">
                                    <label className="app-workspace-field-label">Coverage depth</label>
                                </div>
                                <div className="app-workspace-depth-list" role="radiogroup" aria-label="Coverage depth">
                                    {depthTiers.map(({ id, label, description, estCountLabel, estTimeLabel, isRecommended }) => {
                                        const isSelected = settings.level === id;
                                        return (
                                            <button
                                                key={id}
                                                type="button"
                                                className={`app-workspace-depth-card ${isSelected ? 'is-active' : ''}`}
                                                onClick={() => handleCoverageDepthChange(id)}
                                                role="radio"
                                                aria-checked={isSelected}
                                            >
                                                <div className="app-workspace-depth-card__top">
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                        <span className="app-workspace-depth-name">{label}</span>
                                                        {isSelected && (
                                                            <div className="app-workspace-check-dot">
                                                                <Check size={10} color="#000000" strokeWidth={3} />
                                                            </div>
                                                        )}
                                                    </div>
                                                    {isRecommended && (
                                                        <span className="app-workspace-recommended-badge">RECOMMENDED</span>
                                                    )}
                                                </div>
                                                <span className="app-workspace-depth-sub">{description}</span>
                                                <div className="app-workspace-depth-meta">
                                                    <span>{estCountLabel}</span>
                                                    <span>•</span>
                                                    <span>{estTimeLabel}</span>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Test Suite Includes (Canonical 6 Test Types) */}
                            <div className="app-workspace-deliverables-compact">
                                <div className="app-workspace-deliverables-header">
                                    <span className="app-workspace-deliverables-compact-label">Test suite includes</span>
                                    <span className="app-workspace-deliverables-count">
                                        {activeCategoriesCount} of 6 selected
                                    </span>
                                </div>

                                {isCategoriesCustomized && (
                                    <div className="app-workspace-customized-note">
                                        <Info size={12} color="var(--text-2)" />
                                        <span>Customized: differs from {settings.level} preset</span>
                                    </div>
                                )}

                                <div className="app-workspace-categories-grid">
                                    {CANONICAL_CATEGORY_OPTIONS.map(({ key, label }) => {
                                        const isChecked = Boolean(selectedCategories[key]);
                                        return (
                                            <button
                                                key={key}
                                                type="button"
                                                className={`app-workspace-category-toggle ${isChecked ? 'is-checked' : ''}`}
                                                onClick={() => handleCategoryToggle(key)}
                                                role="checkbox"
                                                aria-checked={isChecked}
                                            >
                                                <div className={`app-workspace-fake-checkbox ${isChecked ? 'is-checked' : ''}`}>
                                                    {isChecked && <Check size={11} color="#000000" strokeWidth={3} />}
                                                </div>
                                                <span>{label}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                    {/* ─── P0. STICKY BOTTOM ACTION BAR (INSIDE FORM VIEW) ─── */}
                    <div className="app-workspace-sticky-action-bar" role="region" aria-label="Requirement actions">
                        <div className="app-workspace-action-left">
                            <button
                                type="button"
                                className="app-workspace-primary-btn"
                                onClick={handleAnalyze}
                                disabled={!isInputValid || isAnalyzing}
                                id="workspace-analyze-btn"
                            >
                                {isAnalyzing ? (
                                    <span>Analyzing requirement…</span>
                                ) : (
                                    <>
                                        <span>Analyze requirement</span>
                                        <kbd className="app-workspace-kbd">Ctrl ↵</kbd>
                                    </>
                                )}
                            </button>

                            {/* Disabled State Reason Text */}
                            {disabledReason && (
                                <span className="app-workspace-disabled-reason" role="status">
                                    {disabledReason}
                                </span>
                            )}
                        </div>

                        <div className="app-workspace-action-right">
                            <button
                                type="button"
                                onClick={handleGenerate}
                                disabled={!isInputValid || isGenerating}
                                className="app-workspace-btn-direct-gen"
                                title="Bypass requirement analysis stage and immediately generate the suite"
                            >
                                <span>Skip to direct generation →</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ─── 6. CONTEXTUAL FLOATING QA COPILOT ─── */}
            <QaCopilotDrawer
                isOpen={isCopilotOpen}
                onClose={() => setIsCopilotOpen(false)}
                onToggle={() => setIsCopilotOpen(!isCopilotOpen)}
                showFloatingTrigger={true}
                suite={suiteData}
                testSuiteId={currentSessionId}
                requirement={requirement}
                requirementTitle={requirementTitle}
            />
        </div>
    );
};

export default WorkspacePage;
