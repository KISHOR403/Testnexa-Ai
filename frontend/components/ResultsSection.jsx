import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
    Copy,
    Save,
    Download,
    ClipboardList,
    AlertCircle,
    CheckSquare,
    MessageSquare,
    Search,
    Shield,
    Filter,
    ExternalLink,
    XCircle,
    Zap,
    Link as LinkIcon,
    Check,
    Layers,
    GitBranch,
    FileText,
    ChevronLeft,
    ChevronRight,
    ChevronDown,
    Lightbulb,
    Code,
    SlidersHorizontal,
    RefreshCw,
    Share2,
    CheckCircle2,
    AlertTriangle,
    Info,
    Database,
    Activity,
    Terminal,
    Edit3,
    Plus,
    Trash2,
    Send,
    Bot,
    User,
    X,
    CheckCheck,
    Lock,
    HelpCircle,
    MoreHorizontal,
    ArrowLeft,
    Copy as CopyIcon,
    Play,
    Circle
} from 'lucide-react';
import RefineRegeneratePanel from './RefineRegeneratePanel';
import QaCopilotDrawer from './copilot/QaCopilotDrawer';
import { InlineTestSignal } from './loading';
import Modal from './ui/Modal';
import NewTestRunModal from './execution/NewTestRunModal';
import { testSuiteService } from '../services/sessionService';
import { caseReviewService } from '../services/caseReviewService';
import ApprovalPill from './testcases/ApprovalPill';
import CaseEditorPanel from './testcases/CaseEditorPanel';
import CaseHistoryDrawer from './testcases/CaseHistoryDrawer';
import CaseRegeneratePanel from './testcases/CaseRegeneratePanel';
import RejectReasonDialog from './testcases/RejectReasonDialog';
import RequirementDrawer from './testcases/RequirementDrawer';
import { useToast } from './common/ToastLiveRegion';
import { normalizeRequirementKey } from '../utils/testSuiteSelectors';
import '../styles/app/WorkspaceDesignSystem.css';
import '../styles/app/SuiteReviewActions.css';

// ─── Status Badge Component (B&W System: Shape & Icon, Never Hue) ───
const StatusBadge = ({ status }) => {
    const s = String(status || '').toLowerCase().trim();
    if (s.includes('fail')) {
        return (
            <span className="tn-status-pill tn-status-pill--failed" title="Failed">
                <X size={11} strokeWidth={2.5} />
                <span>Failed</span>
            </span>
        );
    }
    if (s.includes('pass') || s.includes('approved')) {
        return (
            <span className="tn-status-pill tn-status-pill--passed" title="Passed">
                <Check size={11} strokeWidth={2.5} />
                <span>{s.includes('approved') ? 'Approved' : 'Passed'}</span>
            </span>
        );
    }
    if (s.includes('review') || s.includes('need')) {
        return (
            <span className="tn-status-pill tn-status-pill--review" title="Needs review">
                <HelpCircle size={11} />
                <span>Needs review</span>
            </span>
        );
    }
    return (
        <span className="tn-status-pill tn-status-pill--not-executed" title="Not executed">
            <Circle size={10} strokeWidth={2} />
            <span>Not executed</span>
        </span>
    );
};

// ─── Priority Badge Component (B&W System) ───
const PriorityBadge = ({ priority }) => {
    const p = String(priority || 'Medium').toLowerCase().trim();
    const isHigh = p === 'high' || p === 'critical';
    const isLow = p === 'low' || p === 'trivial';
    return (
        <span className={`tn-prio-tag tn-prio-tag--${isHigh ? 'high' : isLow ? 'low' : 'medium'}`}>
            {isHigh ? 'High' : isLow ? 'Low' : 'Medium'}
        </span>
    );
};

// ─── Type Badge Component (B&W System with Icon) ───
const TypeBadge = ({ type }) => {
    const rawType = String(type || 'Functional').trim();
    const t = rawType.toLowerCase().replace(/\s+/g, '');
    let Icon = FileText;
    if (t.includes('sec')) Icon = Shield;
    else if (t.includes('edge')) Icon = Zap;
    else if (t.includes('neg')) Icon = AlertCircle;
    else if (t.includes('api')) Icon = GitBranch;

    return (
        <span className={`tn-type-tag tn-type-tag--${t}`}>
            <Icon size={11} className="tn-type-tag__icon" />
            <span className="tn-type-tag__text">{rawType}</span>
        </span>
    );
};

// ─── Collapsible Section Component ───
const CollapsibleSection = ({ title, children, defaultOpen = true, count }) => {
    const [isOpen, setIsOpen] = useState(defaultOpen);
    return (
        <div className={`tn-collapsible ${isOpen ? 'is-open' : ''}`}>
            <button className="tn-collapsible__trigger" onClick={() => setIsOpen(!isOpen)}>
                <ChevronRight size={14} className={`tn-collapsible__chevron ${isOpen ? 'is-rotated' : ''}`} />
                <h5>{title}{count !== undefined ? ` (${count})` : ''}</h5>
            </button>
            {isOpen && <div className="tn-collapsible__body">{children}</div>}
        </div>
    );
};

// ─── Helper to determine if an object contains test cases ───
const hasTestCases = (data) => {
    if (!data || typeof data !== 'object') return false;
    const target = data.suiteData || data.suite_data || data.suite || data.data || data;
    return Boolean(
        (Array.isArray(target.testCases) && target.testCases.length > 0) ||
        (Array.isArray(target.tests) && target.tests.length > 0) ||
        (Array.isArray(target.functional) && target.functional.length > 0) ||
        (Array.isArray(target.negative) && target.negative.length > 0) ||
        (Array.isArray(target.edge) && target.edge.length > 0) ||
        (Array.isArray(target.security) && target.security.length > 0) ||
        (Array.isArray(target.nonFunctional) && target.nonFunctional.length > 0) ||
        (Array.isArray(target.apiChecklist) && target.apiChecklist.length > 0) ||
        (Array.isArray(target.api) && target.api.length > 0) ||
        (Array.isArray(data.testCases) && data.testCases.length > 0) ||
        (Array.isArray(data.tests) && data.tests.length > 0) ||
        (Array.isArray(data.functional) && data.functional.length > 0) ||
        (Array.isArray(data.negative) && data.negative.length > 0) ||
        (Array.isArray(data.edge) && data.edge.length > 0) ||
        (Array.isArray(data.security) && data.security.length > 0) ||
        (Array.isArray(data.nonFunctional) && data.nonFunctional.length > 0) ||
        (Array.isArray(data.apiChecklist) && data.apiChecklist.length > 0) ||
        (Array.isArray(data.api) && data.api.length > 0)
    );
};

// ─── Security test case heuristic ───
const isSecurityCase = (tc) => {
    if (!tc || typeof tc !== 'object') return false;
    const id = String(tc.id || tc.testCaseId || '');
    if (/^TC[_-]?FUNC/i.test(id)) return false; // Contract: Functional ID prefix is NEVER Security
    const rawType = String(tc.type || '').toLowerCase();
    if (rawType === 'security') return true;
    if (tc.riskType === 'Security' || tc.businessImpact === 'Security' || tc.concept === 'Security Testing') return true;
    if (tc.id && /_sec_/i.test(tc.id)) return true;
    const text = `${tc.title || ''} ${tc.testScenario || ''} ${tc.scenario || ''} ${tc.module || ''} ${tc.expectedResult || ''} ${Array.isArray(tc.steps) ? tc.steps.map(s => typeof s === 'object' ? `${s.action} ${s.expected}` : String(s)).join(' ') : ''}`.toLowerCase();
    if (/login|auth|sign\s*in/i.test(text) && /success|valid credentials|happy path/i.test(text)) return false;
    return /breach|sql\s*injection|injection|csrf|xss|vulnerab|sanitiz|unauthoriz|privilege\s*escalation|tamper|bypass|replay|session\s*fixation|dos|ddos/i.test(text);
};

// ─── Edge case heuristic ───
const isEdgeCase = (tc, defaultType = '') => {
    if (!tc || typeof tc !== 'object') return false;
    const rawType = String(tc.type || '').toLowerCase();
    if (rawType === 'edge' || rawType === 'edge case' || rawType === 'edgecase' || rawType === 'boundary') return true;
    if (String(defaultType).toLowerCase().includes('edge')) return true;
    if (tc.id && /edge/i.test(tc.id)) return true;
    const text = `${tc.title || ''} ${tc.testScenario || ''} ${tc.scenario || ''}`.toLowerCase();
    return /boundary|threshold|limit|edge\s*case|overflow|underflow|race\s*condition|concurrency/i.test(text);
};

// ─── Helper to flatten test cases into initial state pool ───
const flattenAllTestCases = (result) => {
    if (!result) return [];

    try {
        // If result itself already provides canonical test cases array
        if (Array.isArray(result.testCases) && result.testCases.length > 0) {
            const pool = [];
            const seenIds = new Set();
            result.testCases.forEach((tc) => {
                if (tc && typeof tc === 'object') {
                    const id = tc.id || `TC-${String(pool.length + 1).padStart(3, '0')}`;
                    if (seenIds.has(id)) return;
                    seenIds.add(id);
                    pool.push(tc);
                }
            });
            return pool;
        }

        // Unwrap if result wraps suiteData / data / suite
        const target = (result.suiteData && typeof result.suiteData === 'object' && hasTestCases(result.suiteData))
            ? (result.suiteData.suiteData || result.suiteData.suite || result.suiteData.data || result.suiteData)
            : (result.suite && typeof result.suite === 'object' && hasTestCases(result.suite))
                ? (result.suite.suiteData || result.suite.suite || result.suite.data || result.suite)
                : (result.data && typeof result.data === 'object' && hasTestCases(result.data))
                    ? (result.data.suiteData || result.data.suite || result.data.data || result.data)
                    : result;

        const pool = [];
        const seenIds = new Set();

        const pushAll = (items = [], defaultType = 'Functional') => {
            if (!Array.isArray(items)) return;
            items.forEach((tc) => {
                if (tc && typeof tc === 'object') {
                    const id = tc.id || `TC-${String(pool.length + 1).padStart(3, '0')}`;
                    if (seenIds.has(id)) return;
                    seenIds.add(id);

                    // Determine normalized test case type
                    let normalizedType = tc.type || defaultType;
                    if (isEdgeCase(tc, defaultType)) {
                        normalizedType = 'Edge Case';
                    } else if (defaultType === 'Security' || String(tc.type || '').toLowerCase() === 'security') {
                        normalizedType = 'Security';
                    } else if (isSecurityCase(tc) && (defaultType === 'Non-Functional' || normalizedType === 'Non-Functional' || !tc.type || tc.type === 'Functional' || (tc.id && /_sec_/i.test(tc.id)))) {
                        normalizedType = 'Security';
                    } else if (normalizedType === 'Edge' || normalizedType === 'edge') {
                        normalizedType = 'Edge Case';
                    }

                    pool.push({
                        ...tc,
                        id,
                        title: tc.title || tc.testScenario || tc.scenario || `Verify ${normalizedType} Flow`,
                        scenario: tc.scenario || tc.testScenario || tc.title || 'Specification Verification',
                        type: normalizedType,
                        priority: tc.priority || 'Medium',
                        severity: tc.severity || (tc.priority === 'High' || tc.priority === 'Critical' ? 'Critical' : 'Major'),
                        status: tc.status || 'Needs Review',
                        reqId: normalizeRequirementKey(tc.requirementId || tc.reqId || ''),
                        preconditions: Array.isArray(tc.preconditions)
                            ? tc.preconditions
                            : (tc.preconditions ? [String(tc.preconditions)] : ['User is authenticated in the testing environment.']),
                        steps: Array.isArray(tc.steps) && tc.steps.length > 0
                            ? tc.steps.map(st => typeof st === 'object' ? st : { action: String(st), expected: 'Verification criteria satisfied.' })
                            : [{ action: 'Execute test scenario according to specification constraints.', expected: 'Output satisfies acceptance rules.' }],
                        expectedResult: tc.expectedResult || 'System behaves strictly as defined in requirement specification.',
                        testData: tc.testData || ''
                    });
                }
            });
        };

        // If there is already a flat array of test cases
        if (Array.isArray(target.testCases) && target.testCases.length > 0) {
            pushAll(target.testCases);
        } else if (Array.isArray(target.tests) && target.tests.length > 0) {
            pushAll(target.tests);
        } else {
            // Categorized arrays
            pushAll(target.functional, 'Functional');
            pushAll(target.negative, 'Negative');
            pushAll(target.edge, 'Edge Case');
            pushAll(target.security, 'Security');
            pushAll(target.apiChecklist || target.api, 'API');
            if (Array.isArray(target.nonFunctional)) {
                if (!target.security || target.security.length === 0) {
                    const sec = [];
                    const nf = [];
                    target.nonFunctional.forEach(tc => {
                        if (isSecurityCase(tc)) sec.push(tc);
                        else nf.push(tc);
                    });
                    pushAll(sec, 'Security');
                    pushAll(nf, 'Non-Functional');
                } else {
                    pushAll(target.nonFunctional, 'Non-Functional');
                }
            }
        }

        return pool;
    } catch (err) {
        console.error('Error flattening test cases in ResultsSection:', err);
        return [];
    }
};

// ─── Gherkin Formatter ───
const formatGherkin = (tc) => {
    if (!tc) return '';
    const tag = `@${(tc.type || 'Functional').toLowerCase().replace(/\s+/g, '_')} @${(tc.priority || 'Medium').toLowerCase()}`;
    const pre = Array.isArray(tc.preconditions) && tc.preconditions.length > 0
        ? `    Given ${tc.preconditions.join(' and ')}\n`
        : '    Given the test environment is initialized\n';

    const steps = Array.isArray(tc.steps) && tc.steps.length > 0
        ? tc.steps.map((st, i) => {
            const prefix = i === 0 ? 'When' : 'And';
            const actionText = typeof st === 'object' ? (st.action || st.step) : st;
            const expText = typeof st === 'object' && st.expected ? `\n    Then ${st.expected}` : '';
            return `    ${prefix} ${actionText}${expText}`;
        }).join('\n')
        : '    When the test scenario executes\n    Then the result is validated';

    return `${tag}\nScenario: ${tc.title || tc.testScenario}\n${pre}${steps}\n    Then ${tc.expectedResult || 'State verification passes'}`;
};

// ─── Main Results Section Content ───
const ResultsSectionContent = ({
    result,
    canonicalTests = null,
    hideHeaderStats = false,
    onRefineRegenerate,
    isLatest = true,
    suiteId = null,
    accessRole = null,
    initialTestCaseId = null,
    initialExecute = false
}) => {

    const resolvedSuiteId = suiteId || result?.id || result?._id || result?.sessionId || result?.suiteId;
    const effectiveRole = accessRole || result?.accessRole || (result?.isShared ? 'reviewer' : 'owner');

    // ─── Interactive State ───
    const [testCases, setTestCases] = useState(() => {
        if (Array.isArray(canonicalTests) && canonicalTests.length > 0) return canonicalTests;
        return flattenAllTestCases(result);
    });
    const [suiteStatus, setSuiteStatus] = useState('Needs Review');
    const [activeTab, setActiveTab] = useState('tests');
    const [selectedTcId, setSelectedTcId] = useState(() => testCases[0]?.id || 'TC-001');
    const [searchQuery, setSearchQuery] = useState('');
    const [typeFilter, setTypeFilter] = useState('All');
    const [priorityFilter, setPriorityFilter] = useState('All');
    const [statusFilter, setStatusFilter] = useState('All');
    const [selectedRows, setSelectedRows] = useState([]);
    const [showGherkin, setShowGherkin] = useState(false);

    // ─── Split View Detail Panel Toggle ───
    const [isDetailOpen, setIsDetailOpen] = useState(true);

    // ─── Mobile detail drill-down ───
    const [mobileShowDetail, setMobileShowDetail] = useState(false);
    const initialExecuteHandled = useRef(false);

    useEffect(() => {
        if (!initialTestCaseId) return;
        const testCase = testCases.find(item => String(item.id) === String(initialTestCaseId));
        if (!testCase) return;
        setSelectedTcId(testCase.id);
        setActiveTab('tests');
        setIsDetailOpen(true);
        setMobileShowDetail(true);
    }, [initialTestCaseId, testCases]);

    useEffect(() => {
        if (!initialExecute || !initialTestCaseId || initialExecuteHandled.current) return;
        const testCase = testCases.find(item => String(item.id) === String(initialTestCaseId));
        if (!testCase) return;
        initialExecuteHandled.current = true;
        setSelectedTcId(testCase.id);
        setActiveTab('tests');
        setIsDetailOpen(true);
        setShowRunModal(true);
    }, [initialExecute, initialTestCaseId, testCases]);

    // ─── Inline editing in detail panel ───
    const [isInlineEditing, setIsInlineEditing] = useState(false);
    const [inlineEditData, setInlineEditData] = useState(null);
    const [showSavedFeedback, setShowSavedFeedback] = useState(false);

    // ─── More menu in detail panel ───
    const [showDetailMore, setShowDetailMore] = useState(false);
    const detailMoreRef = useRef(null);

    // ─── Modals and Drawers ───
    const [showAiCopilot, setShowAiCopilot] = useState(false);
    const [showAiInsightsDrawer, setShowAiInsightsDrawer] = useState(false);
    const [showRegenModal, setShowRegenModal] = useState(false);
    const [editingTc, setEditingTc] = useState(null);
    const [regenGoal, setRegenGoal] = useState('Improve scenario clarity and add boundary asserts');
    const [isRegeneratingSingle, setIsRegeneratingSingle] = useState(false);
    const [showApproveModal, setShowApproveModal] = useState(false);
    const [showRunModal, setShowRunModal] = useState(false);
    const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
    const [historyDrawerOpen, setHistoryDrawerOpen] = useState(false);
    const [reqDrawerOpen, setReqDrawerOpen] = useState(false);
    const [activeReqKey, setActiveReqKey] = useState('');
    const { showToast } = useToast?.() || { showToast: null };

    // ─── Export Modal State ───
    const [showExportModal, setShowExportModal] = useState(false);
    const [exportFormat, setExportFormat] = useState('json');
    const [exportOptions, setExportOptions] = useState({
        steps: true,
        expected: true,
        preconditions: true,
        priority: true,
        traceability: true
    });
    const [isExporting, setIsExporting] = useState(false);
    const [exportError, setExportError] = useState(null);

    // ─── Share Modal State ───
    const [showShareModal, setShowShareModal] = useState(false);
    const [shareRole, setShareRole] = useState('Reviewer');
    const [shareToken, setShareToken] = useState('');
    const [shareUrl, setShareUrl] = useState('');
    const [isLoadingShare, setIsLoadingShare] = useState(false);
    const [shareError, setShareError] = useState(null);
    const [copiedLink, setCopiedLink] = useState(false);
    const [copyError, setCopyError] = useState(null);
    const [copiedDetails, setCopiedDetails] = useState(false);
    const [isRefineRegenerating, setIsRefineRegenerating] = useState(false);

    // ─── QA Copilot Integration Handlers ───
    const handleCopilotAddTestCase = (newTestCase) => {
        setTestCases(prev => [newTestCase, ...prev]);
        setSelectedTcId(newTestCase.id);
        setActiveTab('tests');
    };

    const handleCopilotUpdateTestCase = (updatedTestCase) => {
        setTestCases(prev => prev.map(tc => tc.id === updatedTestCase.id ? { ...tc, ...updatedTestCase } : tc));
    };

    // Keep test cases synced if incoming result prop changes completely
    useEffect(() => {
        if (Array.isArray(canonicalTests) && canonicalTests.length > 0) {
            setTestCases(canonicalTests);
        } else {
            setTestCases(flattenAllTestCases(result));
        }
        setSuiteStatus('Needs Review');
    }, [result, canonicalTests]);

    // Close detail more menu on outside click
    useEffect(() => {
        const handler = (e) => {
            if (detailMoreRef.current && !detailMoreRef.current.contains(e.target)) {
                setShowDetailMore(false);
            }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    // Selected Test Case Reference
    const selectedTc = useMemo(() => {
        return testCases.find(tc => tc.id === selectedTcId) || testCases[0] || {};
    }, [testCases, selectedTcId]);

    // Filtered Test Cases
    const filteredTests = useMemo(() => {
        return testCases.filter(tc => {
            const q = searchQuery.toLowerCase();
            const matchesSearch = !searchQuery ||
                (tc.title || '').toLowerCase().includes(q) ||
                (tc.id || '').toLowerCase().includes(q) ||
                (tc.testScenario || '').toLowerCase().includes(q) ||
                (tc.scenario || '').toLowerCase().includes(q) ||
                (tc.expectedResult || '').toLowerCase().includes(q) ||
                (tc.reqId || '').toLowerCase().includes(q) ||
                (tc.module || '').toLowerCase().includes(q);

            const matchesType = (() => {
                if (typeFilter === 'All') return true;

                const filterNorm = typeFilter.toLowerCase().replace(/[\s-_]/g, '');
                const typeNorm = (tc.type || '').toLowerCase().replace(/[\s-_]/g, '');

                // 1. Edge Case filter
                if (filterNorm === 'edgecase' || filterNorm === 'edge') {
                    return (
                        typeNorm === 'edgecase' ||
                        typeNorm === 'edge' ||
                        typeNorm === 'boundary' ||
                        (tc.id && /edge/i.test(tc.id)) ||
                        isEdgeCase(tc)
                    );
                }

                // 2. Security filter
                if (filterNorm === 'security') {
                    return (
                        typeNorm === 'security' ||
                        (tc.id && /_sec_/i.test(tc.id)) ||
                        tc.riskType === 'Security' ||
                        tc.businessImpact === 'Security' ||
                        tc.concept === 'Security Testing' ||
                        isSecurityCase(tc)
                    );
                }

                // 3. Functional filter
                if (filterNorm === 'functional') {
                    return typeNorm === 'functional' || typeNorm === 'functionality';
                }

                // 4. Negative filter
                if (filterNorm === 'negative') {
                    return typeNorm === 'negative';
                }

                // 5. API filter
                if (filterNorm === 'api') {
                    return typeNorm === 'api' || (tc.id && /api/i.test(tc.id));
                }

                return typeNorm === filterNorm;
            })();

            const matchesPriority = priorityFilter === 'All' || tc.priority === priorityFilter;
            const matchesStatus = statusFilter === 'All' ||
                (statusFilter === 'Approved' && tc.status === 'Approved') ||
                (statusFilter === 'Needs Review' && tc.status === 'Needs Review') ||
                (statusFilter === 'Ready' && (tc.status === 'Ready' || tc.status === 'Approved'));

            return matchesSearch && matchesType && matchesPriority && matchesStatus;
        });
    }, [testCases, searchQuery, typeFilter, priorityFilter, statusFilter]);

    // Derived Metrics
    const totalCount = testCases.length;
    const highPriorityCount = useMemo(() => {
        return testCases.filter(tc => {
            const p = (tc.priority || '').toLowerCase();
            return p === 'high' || p === 'critical';
        }).length;
    }, [testCases]);

    const edgeAndSecurityCount = useMemo(() => {
        return testCases.filter(tc => {
            const t = (tc.type || '').toLowerCase();
            return t.includes('edge') || t.includes('sec') || isEdgeCase(tc) || isSecurityCase(tc);
        }).length;
    }, [testCases]);

    const approvedCount = useMemo(() => {
        return testCases.filter(tc => (tc.status || '').toLowerCase() === 'approved').length;
    }, [testCases]);

    const coverageConfidence = useMemo(() => {
        if (totalCount === 0) return 0;
        const types = new Set(testCases.map(tc => (tc.type || '').toLowerCase()));
        let baseCoverage = 45;
        if (types.has('functional')) baseCoverage += 25;
        if (types.has('negative')) baseCoverage += 15;
        if (types.has('edge case') || types.has('edge')) baseCoverage += 10;
        if (types.has('security')) baseCoverage += 5;
        return Math.min(baseCoverage, 100);
    }, [testCases, totalCount]);

    // Dynamic specification requirement groups
    const requirementGroups = useMemo(() => {
        const groups = {};
        const suiteFeatureTitle = result?.feature || result?.testSuiteName || 'Primary Specification Requirements';

        testCases.forEach(tc => {
            const reqKey = normalizeRequirementKey(tc.reqId || tc.requirementId || '');
            if (!groups[reqKey]) {
                const reqTitle = tc.module || `${suiteFeatureTitle} (${reqKey})`;
                groups[reqKey] = {
                    reqId: reqKey,
                    title: reqTitle,
                    tests: []
                };
            }
            groups[reqKey].tests.push(tc);
        });

        return Object.values(groups).map(g => ({
            ...g,
            coveragePct: coverageConfidence || 95
        }));
    }, [testCases, result?.feature, result?.testSuiteName, coverageConfidence]);

    // Dynamic specification gap analysis derived from active suite
    const uncoveredGaps = useMemo(() => {
        if (Array.isArray(result?.coverageGaps) && result.coverageGaps.length > 0) {
            return result.coverageGaps.map(g => {
                if (typeof g === 'object' && g !== null) {
                    return {
                        title: g.title || g.name || 'Boundary Assertion',
                        description: g.description || g.desc || 'Validation boundary requiring test verification.'
                    };
                }
                const parts = String(g).split(':');
                if (parts.length > 1) {
                    return { title: parts[0].trim(), description: parts.slice(1).join(':').trim() };
                }
                return { title: 'Specification Boundary', description: String(g) };
            });
        }

        const gaps = [];
        const hasNegative = testCases.some(tc => (tc.type || '').toLowerCase() === 'negative');
        const hasEdge = testCases.some(tc => (tc.type || '').toLowerCase().includes('edge'));
        const hasSec = testCases.some(tc => (tc.type || '').toLowerCase().includes('sec'));
        const featureName = result?.feature || result?.testSuiteName || 'Target Specification';

        if (!hasNegative) {
            gaps.push({
                title: 'Fault Tolerance & Exception Handling',
                description: `Invalid payload validation, gateway 5xx recovery, and timeout behaviors for ${featureName}.`
            });
        }
        if (!hasEdge) {
            gaps.push({
                title: 'Boundary Limits & Race Conditions',
                description: `High-frequency concurrent requests and boundary thresholds for ${featureName}.`
            });
        }
        if (!hasSec) {
            gaps.push({
                title: 'Authorization & Security Bounds',
                description: `Permission isolation, token expiry handling, and replay prevention for ${featureName}.`
            });
        }

        if (gaps.length === 0) {
            gaps.push({
                title: 'Rate Limiting & Idempotency',
                description: `Ensure rapid repeated dispatches return HTTP 429 and idempotent transactions do not duplicate processing for ${featureName}.`
            });
            gaps.push({
                title: 'Network Partition Resilience',
                description: `Verify graceful degradation and retry backoff under unstable upstream connectivity for ${featureName}.`
            });
        }

        return gaps;
    }, [result?.coverageGaps, result?.feature, result?.testSuiteName, testCases]);

    const uncoveredCount = uncoveredGaps.length;

    // High Risk Cases for Risk Matrix
    const highRiskCases = useMemo(() => {
        const prioritized = testCases.filter(tc => {
            const p = (tc.priority || '').toLowerCase();
            const t = (tc.type || '').toLowerCase();
            const s = (tc.severity || '').toLowerCase();
            return p === 'critical' || p === 'high' || t.includes('sec') || t.includes('edge') || s === 'critical';
        });

        if (prioritized.length > 0) {
            return prioritized.slice(0, 6);
        }
        return testCases.slice(0, 4);
    }, [testCases]);

    const securityWarningTc = useMemo(() => {
        return testCases.find(tc => {
            const isSec = (tc.type || '').toLowerCase() === 'security' || /^TC[_-]?SEC/i.test(tc.id || '');
            const isCritical = (tc.severity || '').toLowerCase() === 'critical';
            return isSec && isCritical;
        }) || null;
    }, [testCases]);

    // Selected Test Case Index for prev / next navigation
    const selectedTcIndex = useMemo(() => {
        return filteredTests.findIndex(tc => tc.id === selectedTc?.id);
    }, [filteredTests, selectedTc]);

    const handlePrevTc = () => {
        if (selectedTcIndex > 0) {
            setSelectedTcId(filteredTests[selectedTcIndex - 1].id);
        }
    };

    const handleNextTc = () => {
        if (selectedTcIndex < filteredTests.length - 1) {
            setSelectedTcId(filteredTests[selectedTcIndex + 1].id);
        }
    };

    const handleCloseDetail = () => {
        setIsDetailOpen(false);
        setMobileShowDetail(false);
    };

    // ─── Selection Handlers ───
    const toggleRowSelect = (id) => {
        setSelectedRows(prev => prev.includes(id) ? prev.filter(r => r !== id) : [...prev, id]);
    };

    const toggleSelectAll = () => {
        if (selectedRows.length === filteredTests.length) {
            setSelectedRows([]);
        } else {
            setSelectedRows(filteredTests.map(tc => tc.id));
        }
    };

    // ─── Bulk Action Handlers ───
    const handleBulkApprove = () => {
        setTestCases(prev => prev.map(tc => selectedRows.includes(tc.id) ? { ...tc, status: 'Approved' } : tc));
        setSelectedRows([]);
    };

    const handleBulkPriority = (newPriority) => {
        setTestCases(prev => prev.map(tc => selectedRows.includes(tc.id) ? { ...tc, priority: newPriority } : tc));
        setSelectedRows([]);
    };

    const handleApproveSuite = () => {
        setTestCases(prev => prev.map(tc => ({ ...tc, approval_status: 'approved', status: 'Approved' })));
        setSuiteStatus('Approved');
        setShowApproveModal(false);
        showToast?.('All test cases approved.');
    };

    // ─── Single Test Approval Handler (Optimistic with Rollback & 10s Undo) ───
    const handleApproveSingle = async (targetCase) => {
        if (!targetCase || effectiveRole === 'viewer') return;
        const caseId = targetCase.id;
        const currentVersion = targetCase.version || 1;
        const currentStatus = String(targetCase.approval_status || targetCase.status || '').toLowerCase();

        if (currentStatus === 'approved') {
            // Revoke approval -> reset to pending
            try {
                const res = await caseReviewService.resetApproval(caseId, currentVersion);
                setTestCases(prev => prev.map(tc => tc.id === caseId ? {
                    ...tc,
                    approval_status: 'pending',
                    status: 'Needs Review',
                    version: res.data?.version ?? currentVersion
                } : tc));
                showToast?.('Approval revoked.');
            } catch (err) {
                if (err.status === 409 || err.code === 'CASE_CHANGED') {
                    showToast?.('This case changed. Review the latest version.');
                } else {
                    showToast?.(err.message || 'Failed to revoke approval.');
                }
            }
            return;
        }

        // Optimistic approve with rollback
        const previousCase = { ...targetCase };
        setTestCases(prev => prev.map(tc => tc.id === caseId ? {
            ...tc,
            approval_status: 'approved',
            status: 'Approved',
            approved_by: 'You',
            approved_at: new Date().toISOString(),
            approved_version: currentVersion
        } : tc));

        try {
            const res = await caseReviewService.approveCase(caseId, currentVersion);
            const updated = res.data || res;
            setTestCases(prev => prev.map(tc => tc.id === caseId ? {
                ...tc,
                ...updated,
                approval_status: 'approved',
                status: 'Approved',
                version: updated.version ?? currentVersion
            } : tc));

            showToast?.('Approved.', {
                onUndo: async () => {
                    await caseReviewService.undoApproval({ caseIds: [caseId] });
                    setTestCases(prev => prev.map(tc => tc.id === caseId ? {
                        ...tc,
                        approval_status: 'pending',
                        status: 'Needs Review'
                    } : tc));
                },
                duration: 10000
            });
        } catch (err) {
            // Rollback optimistic update
            setTestCases(prev => prev.map(tc => tc.id === caseId ? previousCase : tc));
            if (err.status === 409 || err.code === 'CASE_CHANGED') {
                showToast?.('This case changed. Review the latest version.');
            } else {
                showToast?.(err.message || 'Failed to approve test case.');
            }
        }
    };

    const handleRejectCase = async (reason) => {
        if (!selectedTc || effectiveRole === 'viewer') return;
        const caseId = selectedTc.id;
        const currentVersion = selectedTc.version || 1;
        try {
            const res = await caseReviewService.rejectCase(caseId, currentVersion, reason);
            const updated = res.data || res;
            setTestCases(prev => prev.map(tc => tc.id === caseId ? {
                ...tc,
                ...updated,
                approval_status: 'rejected',
                status: 'Rejected',
                rejected_reason: reason
            } : tc));
            showToast?.('Case rejected.');
            setRejectDialogOpen(false);
        } catch (err) {
            if (err.status === 409 || err.code === 'CASE_CHANGED') {
                showToast?.('This case changed. Review the latest version.');
            } else {
                showToast?.(err.message || 'Failed to reject test case.');
            }
        }
    };

    const handleSaveCaseEdit = async (formData) => {
        const caseId = formData.id || selectedTc.id;
        const res = await caseReviewService.updateCase(caseId, formData, {
            version: selectedTc.version || 1,
            confirmUnlinked: formData.confirmUnlinked
        });
        const updated = res.data || res;
        const wasApproved = String(selectedTc.approval_status || selectedTc.status || '').toLowerCase() === 'approved';

        setTestCases(prev => prev.map(tc => tc.id === caseId ? {
            ...tc,
            ...updated,
            version: updated.version,
            approval_status: updated.approval_status || 'pending',
            status: 'Needs Review'
        } : tc));

        setIsInlineEditing(false);
        showToast?.(wasApproved ? 'Saved. Approval reset' : 'Saved.');
    };

    const handleRegenerateApplied = (appliedCase) => {
        const updated = appliedCase.data || appliedCase;
        setTestCases(prev => prev.map(tc => tc.id === updated.id ? {
            ...tc,
            ...updated,
            version: updated.version,
            approval_status: 'pending',
            status: 'Needs Review'
        } : tc));
        setShowRegenModal(false);
        showToast?.('Replaced.', {
            onUndo: async () => {
                if (updated.version > 1) {
                    const restored = await caseReviewService.restoreVersion(updated.id, updated.version - 1);
                    setTestCases(prev => prev.map(tc => tc.id === updated.id ? (restored.data || restored) : tc));
                }
            },
            duration: 10000
        });
    };

    const handleVersionRestored = (restoredCase) => {
        const updated = restoredCase.data || restoredCase;
        setTestCases(prev => prev.map(tc => tc.id === updated.id ? {
            ...tc,
            ...updated,
            approval_status: 'pending',
            status: 'Needs Review'
        } : tc));
        setHistoryDrawerOpen(false);
        showToast?.(`Restored as version ${updated.version || 'new'}. Approval pending.`);
    };

    // ─── Keyboard Navigation (A, E, R, J/K, Enter, Esc) ───
    useEffect(() => {
        const handleKeyDown = (e) => {
            const tagName = e.target?.tagName?.toLowerCase();
            if (tagName === 'input' || tagName === 'textarea' || tagName === 'select' || e.target?.isContentEditable) {
                return;
            }

            if (e.key === 'a' || e.key === 'A') {
                if (selectedTc && !isInlineEditing && !showRegenModal) {
                    e.preventDefault();
                    handleApproveSingle(selectedTc);
                }
            } else if (e.key === 'e' || e.key === 'E') {
                if (selectedTc && !isInlineEditing && !showRegenModal && effectiveRole !== 'viewer') {
                    e.preventDefault();
                    setIsInlineEditing(true);
                }
            } else if (e.key === 'r' || e.key === 'R') {
                if (selectedTc && !isInlineEditing && !showRegenModal && effectiveRole !== 'viewer') {
                    e.preventDefault();
                    setShowRegenModal(true);
                }
            } else if (e.key === 'j' || e.key === 'J') {
                e.preventDefault();
                if (!filteredTests.length) return;
                const currentIndex = filteredTests.findIndex(tc => tc.id === selectedTcId);
                const nextIndex = currentIndex < filteredTests.length - 1 ? currentIndex + 1 : 0;
                setSelectedTcId(filteredTests[nextIndex].id);
            } else if (e.key === 'k' || e.key === 'K') {
                e.preventDefault();
                if (!filteredTests.length) return;
                const currentIndex = filteredTests.findIndex(tc => tc.id === selectedTcId);
                const prevIndex = currentIndex > 0 ? currentIndex - 1 : filteredTests.length - 1;
                setSelectedTcId(filteredTests[prevIndex].id);
            } else if (e.key === 'Escape') {
                if (isDetailOpen || mobileShowDetail) {
                    e.preventDefault();
                    if (isInlineEditing) {
                        setIsInlineEditing(false);
                    } else if (showRegenModal) {
                        setShowRegenModal(false);
                    } else {
                        setIsDetailOpen(false);
                        setMobileShowDetail(false);
                    }
                }
            } else if (e.key === ' ') {
                if (selectedTcId) {
                    e.preventDefault();
                    toggleRowSelect(selectedTcId);
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [filteredTests, selectedTc, selectedTcId, isDetailOpen, mobileShowDetail, isInlineEditing, showRegenModal, effectiveRole]);

    // ─── Add Missing Tests from AI Recommendation ───
    const handleAddMissingTests = () => {
        const featureName = result?.feature || result?.testSuiteName || 'Specification Flow';
        const newTests = uncoveredGaps.map((gap, idx) => ({
            id: `TC-${String(testCases.length + idx + 1).padStart(3, '0')}`,
            title: `${gap.title} - ${featureName}`,
            scenario: gap.description,
            type: gap.title.toLowerCase().includes('security') || gap.title.toLowerCase().includes('authorization') ? 'Security' : 'Edge Case',
            priority: 'High',
            severity: 'Critical',
            status: 'Needs Review',
            reqId: normalizeRequirementKey(testCases[0]?.reqId || testCases[0]?.requirementId || 'REQ_REG_001'),
            preconditions: [`Testing environment configured with network telemetry for ${featureName}.`],
            steps: [
                { action: `Trigger ${gap.title.toLowerCase()} condition under simulated workload.`, expected: 'System detects anomaly boundary and safely isolates transaction.' },
                { action: 'Inspect error status codes, retry-after telemetry, and audit persistence.', expected: 'Consistent state preserved with structured audit log.' }
            ],
            expectedResult: `System reliably executes ${gap.title.toLowerCase()} handling according to specification standards.`,
            testData: `condition: "${gap.title}", scope: "${featureName}"`
        }));

        setTestCases(prev => [...prev, ...newTests]);
        if (newTests.length > 0) {
            setSelectedTcId(newTests[0].id);
        }
        setActiveTab('tests');
        setShowAiInsightsDrawer(false);
    };


    // ─── Copy Details ───
    const handleCopyDetails = (tc) => {
        if (!tc) return;
        const md = `### [${tc.id}] ${tc.title}
- **Type:** ${tc.type} | **Priority:** ${tc.priority} | **Status:** ${tc.status}
- **Traceability:** ${normalizeRequirementKey(tc.reqId || tc.requirementId || 'REQ_REG_001')}
- **Preconditions:** ${Array.isArray(tc.preconditions) ? tc.preconditions.join(', ') : tc.preconditions}
- **Expected Result:** ${tc.expectedResult}`;

        navigator.clipboard.writeText(md);
        setCopiedDetails(true);
        setTimeout(() => setCopiedDetails(false), 2000);
    };

    // ─── Share Link Initialization & Management ───
    useEffect(() => {
        if (!showShareModal) return;
        const targetSuiteId = resolvedSuiteId;
        if (!targetSuiteId) {
            setShareError('Cannot generate share link: missing test suite ID.');
            return;
        }

        let isCurrent = true;
        const initShare = async () => {
            setIsLoadingShare(true);
            setShareError(null);
            setCopyError(null);
            try {
                let res = await testSuiteService.getShareConfig(targetSuiteId).catch(() => null);
                if (!res?.success || !res?.data?.shareToken) {
                    res = await testSuiteService.saveShareConfig(targetSuiteId, {
                        role: shareRole.toLowerCase(),
                        isPublic: true,
                        status: 'active'
                    });
                }

                if (!isCurrent) return;

                if (res?.success && res?.data) {
                    const token = res.data.shareToken;
                    setShareToken(token);
                    if (res.data.role) {
                        const capitalized = res.data.role.charAt(0).toUpperCase() + res.data.role.slice(1);
                        setShareRole(capitalized);
                    }
                    const origin = typeof window !== 'undefined' ? window.location.origin : '';
                    const generatedUrl = `${origin}/suites/${targetSuiteId}?token=${token}&role=${(res.data.role || shareRole).toLowerCase()}`;
                    setShareUrl(generatedUrl);
                } else {
                    setShareError(res?.message || 'Unable to retrieve share link.');
                }
            } catch (err) {
                console.error('Share configuration error:', err);
                if (isCurrent) setShareError(err.message || 'Failed to initialize share link.');
            } finally {
                if (isCurrent) setIsLoadingShare(false);
            }
        };

        initShare();

        return () => {
            isCurrent = false;
        };
    }, [showShareModal, resolvedSuiteId]);

    const handleRoleChange = async (newRole) => {
        setShareRole(newRole);
        if (!resolvedSuiteId) return;

        try {
            setIsLoadingShare(true);
            setShareError(null);
            const res = await testSuiteService.saveShareConfig(resolvedSuiteId, {
                role: newRole.toLowerCase(),
                isPublic: true,
                status: 'active'
            });
            if (res?.success && res?.data) {
                const token = res.data.shareToken || shareToken;
                setShareToken(token);
                const origin = typeof window !== 'undefined' ? window.location.origin : '';
                setShareUrl(`${origin}/suites/${resolvedSuiteId}?token=${token}&role=${newRole.toLowerCase()}`);
            }
        } catch (err) {
            console.error('Failed to update share role:', err);
            setShareError('Failed to update role on server');
        } finally {
            setIsLoadingShare(false);
        }
    };

    const handleCopyShareLink = async () => {
        if (!shareUrl) return;
        setCopyError(null);

        let copySuccess = false;
        try {
            if (navigator?.clipboard?.writeText) {
                await navigator.clipboard.writeText(shareUrl);
                copySuccess = true;
            } else {
                const textArea = document.createElement('textarea');
                textArea.value = shareUrl;
                textArea.style.position = 'fixed';
                textArea.style.opacity = '0';
                document.body.appendChild(textArea);
                textArea.focus();
                textArea.select();
                copySuccess = document.execCommand('copy');
                document.body.removeChild(textArea);
            }
        } catch (err) {
            console.warn('Clipboard write error, falling back:', err);
            try {
                const textArea = document.createElement('textarea');
                textArea.value = shareUrl;
                textArea.style.position = 'fixed';
                textArea.style.opacity = '0';
                document.body.appendChild(textArea);
                textArea.focus();
                textArea.select();
                copySuccess = document.execCommand('copy');
                document.body.removeChild(textArea);
            } catch (fbErr) {
                console.error('Fallback clipboard failed:', fbErr);
            }
        }

        if (copySuccess) {
            setCopiedLink(true);
            setTimeout(() => setCopiedLink(false), 2500);
        } else {
            setCopyError('Could not auto-copy. Please copy link manually.');
        }
    };

    // ─── Export Handler ───
    const handleExecuteExport = () => {
        setIsExporting(true);
        setExportError(null);

        try {
            const suiteTitle = result?.feature || result?.testSuiteName || 'Test Suite';
            const suiteReq = normalizeRequirementKey(testCases[0]?.reqId || testCases[0]?.requirementId || 'REQ_REG_001');
            let content = '';
            let filename = `TestSuite_${suiteTitle.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
            let mime = 'application/json';

            if (exportFormat === 'json') {
                const exportData = {
                    metadata: {
                        suiteName: suiteTitle,
                        requirementId: suiteReq,
                        status: suiteStatus,
                        totalTestCases: testCases.length,
                        coverageConfidence: coverageConfidence,
                        exportedAt: new Date().toISOString(),
                        platform: 'Testnexa AI'
                    },
                    testCases: testCases.map(tc => {
                        const item = {
                            id: tc.id,
                            title: tc.title,
                            type: tc.type,
                            priority: tc.priority,
                            severity: tc.severity,
                            status: tc.status
                        };
                        if (exportOptions.preconditions) item.preconditions = tc.preconditions;
                        if (exportOptions.steps) item.steps = tc.steps;
                        if (exportOptions.expected) item.expectedResult = tc.expectedResult;
                        if (exportOptions.traceability) item.requirementId = tc.reqId || suiteReq;
                        return item;
                    })
                };
                content = JSON.stringify(exportData, null, 2);
                filename += '.json';
                mime = 'application/json';
            } else {
                // CSV & Excel (with UTF-8 BOM \uFEFF for proper Excel character encoding)
                const headers = ['ID', 'Title', 'Type', 'Priority', 'Severity', 'Status'];
                if (exportOptions.preconditions) headers.push('Preconditions');
                if (exportOptions.steps) headers.push('Steps');
                if (exportOptions.expected) headers.push('Expected Result');
                if (exportOptions.traceability) headers.push('Requirement');

                const rows = testCases.map(tc => {
                    const row = [
                        `"${(tc.id || '').replace(/"/g, '""')}"`,
                        `"${(tc.title || '').replace(/"/g, '""')}"`,
                        `"${(tc.type || '').replace(/"/g, '""')}"`,
                        `"${(tc.priority || '').replace(/"/g, '""')}"`,
                        `"${(tc.severity || '').replace(/"/g, '""')}"`,
                        `"${(tc.status || '').replace(/"/g, '""')}"`
                    ];
                    if (exportOptions.preconditions) {
                        const pre = Array.isArray(tc.preconditions) ? tc.preconditions.join('; ') : (tc.preconditions || '');
                        row.push(`"${pre.replace(/"/g, '""')}"`);
                    }
                    if (exportOptions.steps) {
                        const steps = Array.isArray(tc.steps)
                            ? tc.steps.map((s, idx) => `${idx + 1}. ${typeof s === 'object' ? s.action || s.step : s}`).join(' | ')
                            : (tc.steps || '');
                        row.push(`"${steps.replace(/"/g, '""')}"`);
                    }
                    if (exportOptions.expected) {
                        row.push(`"${(tc.expectedResult || '').replace(/"/g, '""')}"`);
                    }
                    if (exportOptions.traceability) {
                        row.push(`"${(tc.reqId || suiteReq).replace(/"/g, '""')}"`);
                    }
                    return row.join(',');
                });

                content = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
                filename += '.csv';
                mime = exportFormat === 'excel' ? 'application/vnd.ms-excel;charset=utf-8;' : 'text/csv;charset=utf-8;';
            }

            const blob = new Blob([content], { type: mime });
            const url = URL.createObjectURL(blob);
            const anchor = document.createElement('a');
            anchor.href = url;
            anchor.download = filename;
            document.body.appendChild(anchor);
            anchor.click();
            document.body.removeChild(anchor);
            URL.revokeObjectURL(url);

            setShowExportModal(false);
        } catch (err) {
            console.error('Export execution error:', err);
            setExportError(err.message || 'Export failed. Please try again.');
        } finally {
            setIsExporting(false);
        }
    };

    // ─── Mobile test case selection ───
    const handleSelectTestMobile = (tcId) => {
        setSelectedTcId(tcId);
        setMobileShowDetail(true);
        setIsInlineEditing(false);
        setShowGherkin(false);
    };

    const handleMobileBack = () => {
        setMobileShowDetail(false);
        setIsInlineEditing(false);
    };

    // ─── Render Detail Panel Content (shared between desktop and mobile) ───
    const renderDetailPanelContent = () => {
        if (!selectedTc || !selectedTc.id) return null;

        // If inline editing
        if (isInlineEditing) {
            return (
                <CaseEditorPanel
                    testCase={selectedTc}
                    suiteRequirements={requirementGroups}
                    onSave={handleSaveCaseEdit}
                    onCancel={() => setIsInlineEditing(false)}
                />
            );
        }

        // If AI regeneration panel
        if (showRegenModal) {
            return (
                <CaseRegeneratePanel
                    testCase={selectedTc}
                    onApplySuccess={handleRegenerateApplied}
                    onClose={() => setShowRegenModal(false)}
                />
            );
        }

        const isApproved = String(selectedTc.approval_status || selectedTc.status || '').toLowerCase() === 'approved';
        const isRejected = String(selectedTc.approval_status || selectedTc.status || '').toLowerCase() === 'rejected';
        const isPending = !isApproved && !isRejected;
        const isViewer = effectiveRole === 'viewer';
        const reqKey = normalizeRequirementKey(selectedTc.reqId || selectedTc.requirementId || 'REQ_REG_001');

        // Normal read-only detail view
        return (
            <div className="tn-detail-container">
                {/* Keyboard Shortcut Hint Bar */}
                <div className="tn-keyboard-hint-bar" title="Keyboard shortcuts available">
                    <span><kbd>A</kbd> Approve</span>
                    <span><kbd>E</kbd> Edit</span>
                    <span><kbd>R</kbd> Regenerate</span>
                    <span><kbd>J</kbd>/<kbd>K</kbd> Navigate</span>
                    <span><kbd>Esc</kbd> Close</span>
                </div>

                {/* 0. Integrated Compact Header / Navigation */}
                <div className="tn-detail-nav-header">
                    <button
                        type="button"
                        className="tn-detail-nav-back"
                        onClick={handleMobileBack}
                        title="Back to test cases list"
                        aria-label="Back to test cases list"
                    >
                        <ArrowLeft size={14} />
                        <span>Test Cases</span>
                    </button>

                    <div className="tn-detail-nav-controls">
                        <button
                            type="button"
                            className="tn-detail-nav-arrow"
                            disabled={selectedTcIndex <= 0}
                            onClick={handlePrevTc}
                            title="Previous test case (K)"
                            aria-label="Previous test case"
                        >
                            <ChevronLeft size={14} />
                        </button>
                        <span className="tn-detail-nav-pagination">
                            {selectedTcIndex >= 0 ? `${selectedTcIndex + 1} of ${filteredTests.length}` : ''}
                        </span>
                        <button
                            type="button"
                            className="tn-detail-nav-arrow"
                            disabled={selectedTcIndex >= filteredTests.length - 1}
                            onClick={handleNextTc}
                            title="Next test case (J)"
                            aria-label="Next test case"
                        >
                            <ChevronRight size={14} />
                        </button>
                        <div className="tn-detail-nav-divider" />
                        <button
                            type="button"
                            className="tn-detail-nav-close"
                            onClick={handleCloseDetail}
                            title="Close detail panel (Esc)"
                            aria-label="Close detail panel"
                        >
                            <X size={15} />
                        </button>
                    </div>
                </div>

                {/* Main scrollable body container with consistent padding and spacing */}
                <div className="tn-detail-body">
                    {/* 1. Test Case ID, Version & Review Status */}
                    <div className="tn-detail-id-bar">
                        <div className="tn-detail-id-left">
                            <span className="tn-tc-id-lg">{selectedTc.id}</span>
                            <button
                                type="button"
                                className="tn-req-pill tn-req-pill--interactive"
                                onClick={() => {
                                    setActiveReqKey(reqKey);
                                    setReqDrawerOpen(true);
                                }}
                                title="Open requirement details"
                            >
                                <span className="tn-req-pill-dot" />
                                {reqKey}
                            </button>
                            <span className="tn-version-badge" title="Test case version">
                                v{selectedTc.version || 1}
                            </span>
                        </div>
                        <div className="tn-detail-id-right">
                            <ApprovalPill status={selectedTc.approval_status || selectedTc.status} staleReason={selectedTc.stale_reason} />
                            <StatusBadge status={selectedTc.executionStatus || 'Not executed'} />
                        </div>
                    </div>

                    {/* 2. Test Case Title */}
                    <div className="tn-detail-title-block">
                        <h3 className="tn-detail-title">{selectedTc.title}</h3>
                        {selectedTc.scenario && selectedTc.scenario !== selectedTc.title && (
                            <p className="tn-detail-scenario">{selectedTc.scenario}</p>
                        )}
                    </div>

                    {/* 3. Primary Actions: Approve, Edit, Regenerate */}
                    <div className="tn-detail-actions-bar">
                        {isPending && (
                            <button
                                type="button"
                                className="tn-app-btn tn-app-btn--primary tn-app-btn--sm"
                                disabled={isViewer}
                                onClick={() => handleApproveSingle(selectedTc)}
                                title={isViewer ? "You need editor access" : "Approve test case (A)"}
                                style={{ background: '#fff', color: '#000', border: '1px solid #fff', fontWeight: 600 }}
                            >
                                <Check size={13} />
                                <span>Approve</span>
                            </button>
                        )}

                        {isApproved && (
                            <div className="tn-approved-byline" style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.72)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                <Check size={13} />
                                <span>Approved by {selectedTc.approved_by || 'reviewer'} on {new Date(selectedTc.approved_at || Date.now()).toLocaleDateString()}, v{selectedTc.version || 1}</span>
                            </div>
                        )}

                        {isRejected && (
                            <div className="tn-rejected-byline" style={{ fontSize: '0.8rem', color: '#fff', background: '#1c1c1c', padding: '4px 8px', borderRadius: '4px', border: '1px solid rgba(255,255,255,0.2)' }}>
                                <span>Rejected: {selectedTc.rejected_reason || 'See details'}</span>
                            </div>
                        )}

                        <button
                            type="button"
                            className="tn-app-btn tn-app-btn--secondary tn-app-btn--sm"
                            disabled={isViewer}
                            onClick={() => setIsInlineEditing(true)}
                            title={isViewer ? "You need editor access" : "Edit test case (E)"}
                        >
                            <Edit3 size={13} />
                            <span>Edit</span>
                        </button>
                        <button
                            type="button"
                            className="tn-app-btn tn-app-btn--secondary tn-app-btn--sm"
                            disabled={isViewer}
                            onClick={() => setShowRegenModal(true)}
                            title={isViewer ? "You need editor access" : "Regenerate test case (R)"}
                        >
                            <RefreshCw size={13} />
                            <span>Regenerate</span>
                        </button>
                        <div className="tn-detail-more-wrap" ref={detailMoreRef}>
                            <button
                                type="button"
                                className="tn-app-btn tn-app-btn--secondary tn-app-btn--sm tn-btn-icon-only"
                                onClick={() => setShowDetailMore(!showDetailMore)}
                                title="More actions"
                                aria-label="More actions"
                            >
                                <MoreHorizontal size={14} />
                            </button>
                            {showDetailMore && (
                                <div className="tn-detail-more-dropdown">
                                    {isApproved && (
                                        <button type="button" disabled={isViewer} onClick={() => { handleApproveSingle(selectedTc); setShowDetailMore(false); }}>
                                            <RotateCcw size={13} />
                                            <span>Revoke approval</span>
                                        </button>
                                    )}
                                    {!isRejected && (
                                        <button type="button" disabled={isViewer} onClick={() => { setRejectDialogOpen(true); setShowDetailMore(false); }}>
                                            <X size={13} />
                                            <span>Reject</span>
                                        </button>
                                    )}
                                    {isRejected && (
                                        <button type="button" disabled={isViewer} onClick={() => { handleApproveSingle(selectedTc); setShowDetailMore(false); }}>
                                            <RotateCcw size={13} />
                                            <span>Reset to pending</span>
                                        </button>
                                    )}
                                    <button type="button" onClick={() => { navigator.clipboard.writeText(selectedTc.id); setShowDetailMore(false); showToast?.('Case ID copied.'); }}>
                                        <Copy size={13} />
                                        <span>Copy ID</span>
                                    </button>
                                    <button type="button" onClick={() => { setHistoryDrawerOpen(true); setShowDetailMore(false); }}>
                                        <Clock size={13} />
                                        <span>View history</span>
                                    </button>
                                    <button type="button" onClick={() => { setShowGherkin(!showGherkin); setShowDetailMore(false); }}>
                                        <Code size={13} />
                                        <span>{showGherkin ? 'Hide BDD Spec' : 'BDD Specification'}</span>
                                    </button>
                                    <button type="button" onClick={() => { handleCopyDetails(selectedTc); setShowDetailMore(false); }}>
                                        <Copy size={13} />
                                        <span>{copiedDetails ? 'Copied!' : 'Copy as Markdown'}</span>
                                    </button>
                                    <button
                                        type="button"
                                        disabled={isViewer}
                                        style={{ color: 'rgba(255,255,255,0.7)' }}
                                        onClick={() => {
                                            if (window.confirm(`Delete ${selectedTc.id}? This cannot be undone.`)) {
                                                setTestCases(prev => prev.filter(tc => tc.id !== selectedTc.id));
                                                setIsDetailOpen(false);
                                                showToast?.('Case deleted.');
                                            }
                                            setShowDetailMore(false);
                                        }}
                                    >
                                        <Trash2 size={13} />
                                        <span>Delete</span>
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* 4. Structured Metadata Grid */}
                    <div className="tn-detail-meta-grid">
                        <div className="tn-meta-item">
                            <span className="tn-meta-label">Type</span>
                            <div className="tn-meta-value">
                                <TypeBadge type={selectedTc.type} />
                            </div>
                        </div>
                        <div className="tn-meta-item">
                            <span className="tn-meta-label">Priority</span>
                            <div className="tn-meta-value">
                                <PriorityBadge priority={selectedTc.priority} />
                            </div>
                        </div>
                        <div className="tn-meta-item">
                            <span className="tn-meta-label">Severity</span>
                            <div className="tn-meta-value">
                                <span className={`tn-sev-tag tn-sev-tag--${(selectedTc.severity || 'Major').toLowerCase()}`}>
                                    {(selectedTc.severity || 'Major').toLowerCase() === 'critical' && <AlertTriangle size={11} style={{ marginRight: 4, display: 'inline-block', verticalAlign: 'middle' }} />}
                                    {selectedTc.severity || 'Major'}
                                </span>
                            </div>
                        </div>
                        <div className="tn-meta-item">
                            <span className="tn-meta-label">Traceability</span>
                            <div className="tn-meta-value">
                                <button
                                    type="button"
                                    className="tn-req-pill tn-req-pill--interactive"
                                    onClick={() => {
                                        setActiveReqKey(reqKey);
                                        setReqDrawerOpen(true);
                                    }}
                                    title="Open requirement details"
                                >
                                    <span className="tn-req-pill-dot" />
                                    {reqKey}
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Gherkin View or Main Details Body */}
                    {showGherkin ? (
                        <div className="tn-gherkin-view">
                            <div className="tn-gherkin-header">
                                <span>Cucumber / Behave Gherkin Feature</span>
                            </div>
                            <pre className="tn-gherkin-code">
                                <code>{formatGherkin(selectedTc)}</code>
                            </pre>
                        </div>
                    ) : (
                        <div className="tn-detail-sections">
                            {/* 5. Preconditions */}
                            <div className="tn-detail-section">
                                <h5 className="tn-detail-section-title">Preconditions</h5>
                                <div className="tn-preconditions-box">
                                    {Array.isArray(selectedTc.preconditions) && selectedTc.preconditions.length > 0 ? (
                                        <ul className="tn-preconditions-list">
                                            {selectedTc.preconditions.map((p, idx) => (
                                                <li key={idx} className="tn-precondition-item">
                                                    <span className="tn-precondition-bullet">•</span>
                                                    <span className="tn-precondition-text">{p}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    ) : (
                                        <p className="tn-precon-text">
                                            {selectedTc.preconditions || 'Standard testing environment is initialized.'}
                                        </p>
                                    )}
                                </div>
                            </div>

                            {/* 6. Numbered Test Steps with Expected Results */}
                            <div className="tn-detail-section">
                                <h5 className="tn-detail-section-title">
                                    Test Steps ({selectedTc.steps?.length || 0})
                                </h5>
                                <div className="tn-detail-steps-flow">
                                    {Array.isArray(selectedTc.steps) && selectedTc.steps.length > 0 ? (
                                        selectedTc.steps.map((st, idx) => {
                                            const numStr = String(idx + 1).padStart(2, '0');
                                            const isObj = typeof st === 'object' && st !== null;
                                            const actionText = isObj ? (st.action || st.step) : st;
                                            const expectedText = isObj ? st.expected : null;
                                            const stepData = isObj ? st.data : null;

                                            return (
                                                <div key={idx} className="tn-step-card">
                                                    <div className="tn-step-badge-col">
                                                        <span className="tn-step-num">{numStr}</span>
                                                    </div>
                                                    <div className="tn-step-body">
                                                        <div className="tn-step-action-row">
                                                            <span className="tn-step-action-label">Action</span>
                                                            <p className="tn-step-action-text">{actionText}</p>
                                                        </div>
                                                        {stepData && (
                                                            <div className="tn-step-expected-row">
                                                                <span className="tn-step-expected-label">Test Data</span>
                                                                <p className="tn-step-expected-text"><code>{typeof stepData === 'string' ? stepData : JSON.stringify(stepData)}</code></p>
                                                            </div>
                                                        )}
                                                        {expectedText && (
                                                            <div className="tn-step-expected-row">
                                                                <span className="tn-step-expected-label">Expected Result</span>
                                                                <p className="tn-step-expected-text">{expectedText}</p>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })
                                    ) : (
                                        <p className="tn-detail-empty">1. Execute test scenario according to specification constraints.</p>
                                    )}
                                </div>
                            </div>

                            {/* 7. Overall Expected Result */}
                            <div className="tn-detail-section">
                                <h5 className="tn-detail-section-title">Expected Result</h5>
                                <div className="tn-expected-result-card">
                                    <CheckSquare size={16} className="tn-expected-icon" />
                                    <p className="tn-expected-text">
                                        {selectedTc.expectedResult || 'System behaves strictly as defined in requirement specification.'}
                                    </p>
                                </div>
                            </div>

                            {selectedTc.rationale && (
                                <div className="tn-detail-section">
                                    <h5 className="tn-detail-section-title">Rationale</h5>
                                    <p className="tn-detail-text">{selectedTc.rationale}</p>
                                </div>
                            )}

                            {/* Additional info: Test Data */}
                            {selectedTc.testData && (
                                <div className="tn-detail-section">
                                    <h5 className="tn-detail-section-title">Test Data & Parameters</h5>
                                    <pre className="tn-code-block">{selectedTc.testData}</pre>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        );
    };

    return (
        <div className="tn-app-workspace">
            {/* ─── 1. Top Suite Header & Summary Bar (Hidden when integrated into Test Suite Detail Page) ─── */}
            {!hideHeaderStats && (
                <>
                    <div className="tn-app-header">
                        <div className="tn-app-header__identity">
                            <h2 className="tn-suite-title">{result.feature || result.testSuiteName || 'Test Suite Specification'}</h2>
                            <div className="tn-app-header__tags">
                                <span className="tn-tag tn-tag--req">{normalizeRequirementKey(testCases[0]?.reqId || testCases[0]?.requirementId || 'REQ_REG_001')}</span>
                                <span className={`tn-tag ${suiteStatus === 'Approved' ? 'tn-tag--ready' : 'tn-tag--alert'}`}>
                                    <span className="tn-status-dot" /> {suiteStatus === 'Approved' ? 'Approved' : 'Needs Review'}
                                </span>
                            </div>
                        </div>

                        <div className="tn-app-header__actions">
                            <button
                                type="button"
                                className="tn-app-btn tn-app-btn--primary"
                                onClick={() => setShowRunModal(true)}
                                title="Create and execute a test run (Manual, Playwright, or Mixed)"
                                data-testid="execute-suite-btn"
                                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                            >
                                <Play size={13} fill="currentColor" />
                                <span>Execute Run</span>
                            </button>

                            <button
                                type="button"
                                className="tn-app-btn tn-app-btn--secondary"
                                onClick={() => setShowShareModal(true)}
                                title="Share test suite"
                                data-testid="share-suite-btn"
                            >
                                <Share2 size={14} />
                                <span>Share</span>
                            </button>

                            <button
                                type="button"
                                className="tn-app-btn tn-app-btn--secondary"
                                onClick={() => setShowExportModal(true)}
                                title="Export suite to CSV, JSON, Excel"
                                data-testid="export-suite-btn"
                            >
                                <Download size={14} />
                                <span>Export</span>
                            </button>

                            {/* Approve Suite CTA (Hidden if viewer) */}
                            {effectiveRole !== 'viewer' && (
                                suiteStatus !== 'Approved' ? (
                                    <button
                                        type="button"
                                        className="tn-app-btn tn-app-btn--primary"
                                        onClick={() => setShowApproveModal(true)}
                                        title="Approve all test cases for execution"
                                        data-testid="approve-suite-btn"
                                    >
                                        <CheckCheck size={14} />
                                        <span>Approve Suite</span>
                                    </button>
                                ) : (
                                    <span className="tn-app-approved-tag">
                                        <Check size={14} /> Ready for Execution
                                    </span>
                                )
                            )}
                        </div>
                    </div>

                    {/* ─── 2. Compact Secondary Summary Metric Row ─── */}
                    <div className="tn-app-summary-bar">
                        <div className="tn-app-stat">
                            <span className="tn-app-stat__num">{totalCount}</span>
                            <span className="tn-app-stat__label">Total Test Cases</span>
                        </div>
                        <div className="tn-app-stat-divider" />
                        <div className="tn-app-stat">
                            <span className="tn-app-stat__num">{coverageConfidence}%</span>
                            <span className="tn-app-stat__label">Requirement Coverage</span>
                        </div>
                        <div className="tn-app-stat-divider" />
                        <div className="tn-app-stat">
                            <span className="tn-app-stat__num">{highPriorityCount}</span>
                            <span className="tn-app-stat__label">High Priority</span>
                        </div>
                        <div className="tn-app-stat-divider" />
                        <div className="tn-app-stat">
                            <span className="tn-app-stat__num">{edgeAndSecurityCount}</span>
                            <span className="tn-app-stat__label">Edge & Security</span>
                        </div>
                        <div className="tn-app-stat-divider" />
                        <div className="tn-app-stat">
                            <span className="tn-app-stat__num">{approvedCount} / {totalCount}</span>
                            <span className="tn-app-stat__label">Approved Cases</span>
                        </div>
                    </div>
                </>
            )}

            {/* ─── 3. Suite-Level AI Insights Bar (Separate Chips with Counts & Actions) ─── */}
            <div className="tn-ai-insights-bar">
                <div className="tn-ai-insights-bar__left">
                    <span className="tn-ai-sparkle-pill"><Lightbulb size={12} /> INSIGHTS</span>
                    <div className="tn-ai-insights-chips">
                        {uncoveredCount > 0 && (
                            <button
                                type="button"
                                className="tn-insight-chip"
                                onClick={() => setActiveTab('coverage')}
                                title="View uncovered requirement gaps"
                            >
                                <span>{uncoveredCount} coverage {uncoveredCount === 1 ? 'gap' : 'gaps'}, Review &rarr;</span>
                            </button>
                        )}
                        {securityWarningTc && (
                            <button
                                type="button"
                                className="tn-insight-chip"
                                onClick={() => {
                                    setSelectedTcId(securityWarningTc.id);
                                    setIsDetailOpen(true);
                                    setActiveTab('tests');
                                }}
                                title={`Navigate to ${securityWarningTc.id}`}
                            >
                                <span>1 case needs verification, Open ({securityWarningTc.id}) &rarr;</span>
                            </button>
                        )}
                        {!uncoveredCount && !securityWarningTc && (
                            <span className="tn-insight-chip tn-insight-chip--ready">All requirements verified &bull; Suite is consistent</span>
                        )}
                    </div>
                </div>
                <button
                    className="tn-app-btn tn-app-btn--secondary tn-app-btn--sm"
                    onClick={() => setShowAiInsightsDrawer(true)}
                >
                    Review Details &rarr;
                </button>
            </div>

            {/* ─── 4. Application Navigation Tabs ─── */}
            <div className="tn-app-tabs">
                <button
                    className={`tn-app-tab ${activeTab === 'tests' ? 'is-active' : ''}`}
                    onClick={() => setActiveTab('tests')}
                >
                    <FileText size={15} />
                    <span>Test Cases</span>
                    <span className="tn-app-tab__badge">{totalCount}</span>
                </button>
                <button
                    className={`tn-app-tab ${activeTab === 'coverage' ? 'is-active' : ''}`}
                    onClick={() => setActiveTab('coverage')}
                >
                    <Layers size={15} />
                    <span>Coverage</span>
                    <span className="tn-app-tab__badge">{coverageConfidence}%</span>
                </button>
                <button
                    className={`tn-app-tab ${activeTab === 'risks' ? 'is-active' : ''}`}
                    onClick={() => setActiveTab('risks')}
                >
                    <Shield size={15} />
                    <span>Risks</span>
                    <span className="tn-app-tab__badge tn-app-tab__badge--alert">{uncoveredCount}</span>
                </button>
                <button
                    className={`tn-app-tab ${activeTab === 'traceability' ? 'is-active' : ''}`}
                    onClick={() => setActiveTab('traceability')}
                >
                    <GitBranch size={15} />
                    <span>Traceability</span>
                </button>
            </div>

            {/* ─── 5. Main Viewport Area ─── */}
            <div className="tn-app-viewport">
                {/* ─── TEST CASES TAB: PRIMARY MASTER-DETAIL WORKSPACE ─── */}
                {activeTab === 'tests' && (
                    <div className="tn-app-tests-view">
                        {/* Compact Toolbar */}
                        <div className="tn-app-toolbar">
                            <div className="tn-app-toolbar__left">
                                <div className="tn-app-search">
                                    <Search size={14} />
                                    <input
                                        type="text"
                                        placeholder="Search test cases..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                    />
                                    {searchQuery && (
                                        <button className="tn-app-search__clear" onClick={() => setSearchQuery('')}>
                                            <XCircle size={14} />
                                        </button>
                                    )}
                                </div>

                                <div className="tn-app-filter-pills">
                                    {['All', 'Functional', 'Negative', 'Edge Case', 'Security'].map((t) => (
                                        <button
                                            key={t}
                                            className={`tn-filter-pill ${typeFilter === t ? 'is-active' : ''}`}
                                            onClick={() => setTypeFilter(t)}
                                        >
                                            {t}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="tn-app-toolbar__right">
                                <div className="tn-app-select-filter">
                                    <Filter size={13} />
                                    <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
                                        <option value="All">All Priorities</option>
                                        <option value="Critical">Critical</option>
                                        <option value="High">High</option>
                                        <option value="Medium">Medium</option>
                                        <option value="Low">Low</option>
                                    </select>
                                </div>

                                <div className="tn-app-select-filter">
                                    <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                                        <option value="All">All Statuses</option>
                                        <option value="Needs Review">Needs Review</option>
                                        <option value="Approved">Approved</option>
                                    </select>
                                </div>

                                <span className="tn-app-count-label">{filteredTests.length} of {totalCount} tests</span>
                            </div>
                        </div>

                        {/* Floating Bulk Actions Bar */}
                        {selectedRows.length > 0 && (
                            <div className="tn-bulk-floating animate-slide-up">
                                <span className="tn-bulk-count">
                                    <strong>{selectedRows.length}</strong> test cases selected
                                </span>
                                <div className="tn-bulk-actions">
                                    <button
                                        className="tn-app-btn tn-app-btn--primary tn-app-btn--sm"
                                        onClick={handleBulkApprove}
                                    >
                                        <Check size={13} />
                                        <span>Approve ({selectedRows.length})</span>
                                    </button>
                                    <div className="tn-app-select-filter tn-app-select-filter--compact">
                                        <select onChange={(e) => e.target.value && handleBulkPriority(e.target.value)} defaultValue="">
                                            <option value="" disabled>Change Priority...</option>
                                            <option value="Critical">Critical</option>
                                            <option value="High">High</option>
                                            <option value="Medium">Medium</option>
                                            <option value="Low">Low</option>
                                        </select>
                                    </div>
                                    <button
                                        className="tn-app-btn tn-app-btn--secondary tn-app-btn--sm"
                                        onClick={() => setShowExportModal(true)}
                                    >
                                        <Download size={13} />
                                        <span>Export Selected</span>
                                    </button>
                                    <button className="tn-bulk-close" onClick={() => setSelectedRows([])} title="Clear selection">
                                        <X size={15} />
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Master-Detail Split Container */}
                        {filteredTests.length === 0 ? (
                            <div className="tn-empty-filter-state">
                                <Search size={28} className="text-slate-500" />
                                <h4>No test cases match your filters</h4>
                                <p>Try clearing search keywords or selecting "All" categories.</p>
                                <button
                                    className="tn-app-btn tn-app-btn--secondary"
                                    onClick={() => { setSearchQuery(''); setTypeFilter('All'); setPriorityFilter('All'); setStatusFilter('All'); }}
                                >
                                    Reset Filters
                                </button>
                            </div>
                        ) : (
                            <div className={`tn-app-split-workspace ${!isDetailOpen ? 'tn-split--detail-closed' : 'tn-split--detail-open'} ${mobileShowDetail ? 'tn-mobile-detail-active' : ''}`}>
                                {/* Left: Data Table & Mobile Cards */}
                                <div className="tn-app-table-pane">
                                    {/* Desktop Data Table (hidden on mobile via CSS) */}
                                    <table className="tn-qa-table tn-qa-desktop-table">
                                        <thead>
                                            <tr>
                                                <th className="tn-th-select">
                                                    <input
                                                        type="checkbox"
                                                        checked={filteredTests.length > 0 && selectedRows.length === filteredTests.length}
                                                        onChange={toggleSelectAll}
                                                        aria-label="Select all tests"
                                                    />
                                                </th>
                                                <th className="tn-th-id">ID</th>
                                                <th className="tn-th-title">Test Scenario & Title</th>
                                                <th className="tn-th-type">Type</th>
                                                <th className="tn-th-priority">Priority</th>
                                                <th className="tn-th-approval">Approval</th>
                                                <th className="tn-th-status">Status</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {filteredTests.map((tc) => {
                                                const isSelected = selectedTcId === tc.id;
                                                const isChecked = selectedRows.includes(tc.id);
                                                return (
                                                    <tr
                                                        key={tc.id}
                                                        className={`tn-qa-row ${isSelected && isDetailOpen ? 'is-selected' : ''}`}
                                                        onClick={() => {
                                                            setSelectedTcId(tc.id);
                                                            setIsDetailOpen(true);
                                                            setIsInlineEditing(false);
                                                            setShowRegenModal(false);
                                                            setShowGherkin(false);
                                                            // On mobile, drill into detail
                                                            if (window.innerWidth < 768) {
                                                                handleSelectTestMobile(tc.id);
                                                            }
                                                        }}
                                                    >
                                                        <td className="tn-td-select" onClick={(e) => e.stopPropagation()}>
                                                            <input
                                                                type="checkbox"
                                                                checked={isChecked}
                                                                onChange={() => toggleRowSelect(tc.id)}
                                                                aria-label={`Select ${tc.id}`}
                                                            />
                                                        </td>
                                                        <td className="tn-td-id">
                                                            <span className="tn-tc-id">{tc.id}</span>
                                                        </td>
                                                        <td className="tn-td-title">
                                                            <div className="tn-tc-title-cell">
                                                                <span className="tn-tc-title-main">{tc.title}</span>
                                                                <span className="tn-tc-title-sub">{tc.scenario || tc.testScenario || 'Specification Verification'}</span>
                                                            </div>
                                                        </td>
                                                        <td className="tn-td-type">
                                                            <TypeBadge type={tc.type} />
                                                        </td>
                                                        <td className="tn-td-priority">
                                                            <PriorityBadge priority={tc.priority} />
                                                        </td>
                                                        <td className="tn-td-approval">
                                                            <ApprovalPill status={tc.approval_status || tc.status} staleReason={tc.stale_reason} />
                                                        </td>
                                                        <td className="tn-td-status">
                                                            <StatusBadge status={tc.executionStatus || 'Not executed'} />
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>

                                    {/* Mobile Stacked Test Cards (< 768px, shown on mobile via CSS) */}
                                    <div className="tn-qa-mobile-list" role="list" aria-label="Test cases list">
                                        {filteredTests.map((tc) => {
                                            const isSelected = selectedTcId === tc.id;
                                            const isChecked = selectedRows.includes(tc.id);
                                            const stepsCount = Array.isArray(tc.steps) ? tc.steps.length : 0;
                                            const reqKey = normalizeRequirementKey(tc.reqId || tc.requirementId || 'REQ_REG_001');
                                            return (
                                                <div
                                                    key={tc.id}
                                                    className={`tn-qa-mobile-card ${isSelected ? 'is-selected' : ''}`}
                                                    onClick={() => handleSelectTestMobile(tc.id)}
                                                    role="listitem"
                                                    tabIndex={0}
                                                >
                                                    <div className="tn-mobile-card__header">
                                                        <div className="tn-mobile-card__select" onClick={(e) => e.stopPropagation()}>
                                                            <input
                                                                type="checkbox"
                                                                checked={isChecked}
                                                                onChange={() => toggleRowSelect(tc.id)}
                                                                aria-label={`Select ${tc.id}`}
                                                            />
                                                            <span className="tn-tc-id">{tc.id}</span>
                                                        </div>
                                                        <div className="tn-mobile-card__badges">
                                                            <ApprovalPill status={tc.approval_status || tc.status} staleReason={tc.stale_reason} size="sm" />
                                                            <StatusBadge status={tc.executionStatus || 'Not executed'} />
                                                        </div>
                                                    </div>

                                                    <div className="tn-mobile-card__title-row">
                                                        <h4 className="tn-mobile-card__title">{tc.title}</h4>
                                                        {(tc.scenario || tc.testScenario) && (tc.scenario || tc.testScenario) !== tc.title && (
                                                            <p className="tn-mobile-card__scenario">{tc.scenario || tc.testScenario}</p>
                                                        )}
                                                    </div>

                                                    <div className="tn-mobile-card__footer">
                                                        <div className="tn-mobile-card__meta-tags">
                                                            <TypeBadge type={tc.type} />
                                                            <PriorityBadge priority={tc.priority} />
                                                            <button
                                                                type="button"
                                                                className="tn-req-pill tn-req-pill--interactive"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setActiveReqKey(reqKey);
                                                                    setReqDrawerOpen(true);
                                                                }}
                                                            >
                                                                <span className="tn-req-pill-dot" />
                                                                {reqKey}
                                                            </button>
                                                            {stepsCount > 0 && (
                                                                <span className="tn-mobile-card__steps-badge">
                                                                    {stepsCount} {stepsCount === 1 ? 'step' : 'steps'}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="tn-mobile-card__action">
                                                            <span>Details</span>
                                                            <ChevronRight size={14} />
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* Right: Test Case Detail Panel */}
                                {isDetailOpen && (
                                    <div className={`tn-app-detail-pane ${mobileShowDetail ? 'tn-mobile-detail-visible' : ''}`}>
                                        {renderDetailPanelContent()}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}

                {/* ─── COVERAGE TAB ─── */}
                {activeTab === 'coverage' && (
                    <div className="tn-app-coverage-view">
                        <div className="tn-coverage-header">
                            <div>
                                <h4>Requirement Coverage Matrix</h4>
                                <p>Systematic verification status mapped to specification requirements.</p>
                            </div>
                            <span className="tn-coverage-overall-badge">{coverageConfidence}% Total Verified</span>
                        </div>

                        <div className="tn-coverage-list">
                            {requirementGroups.map((group) => (
                                <div key={group.reqId} className="tn-coverage-row">
                                    <div className="tn-coverage-row__meta">
                                        <div className="tn-coverage-row__meta-left">
                                            <span className="tn-tc-id">{group.reqId}</span>
                                            <strong>{group.title}</strong>
                                        </div>
                                        <span className="tn-coverage-count">{group.tests.length} Tests Covered</span>
                                    </div>
                                    <div className="tn-coverage-row__bar-wrap">
                                        <div className="tn-coverage-bar">
                                            <div className="tn-coverage-bar__fill" style={{ width: `${group.coveragePct}%` }} />
                                        </div>
                                        <span className="tn-coverage-pct">{group.coveragePct}%</span>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Uncovered Gaps Callout */}
                        {uncoveredGaps.length > 0 && (
                            <div className="tn-uncovered-box">
                                <div className="tn-uncovered-header">
                                    <AlertTriangle size={18} className="text-amber-400" />
                                    <div>
                                        <h5>Uncovered Specification Areas ({uncoveredGaps.length})</h5>
                                        <p>Identified logic gaps where additional boundary assertions are recommended:</p>
                                    </div>
                                </div>
                                <ul className="tn-uncovered-list">
                                    {uncoveredGaps.map((gap, i) => (
                                        <li key={i}>
                                            <strong>{gap.title}:</strong> {gap.description}
                                        </li>
                                    ))}
                                </ul>
                                <button className="tn-app-btn tn-app-btn--primary tn-app-btn--sm" onClick={handleAddMissingTests}>
                                    <Zap size={13} />
                                    <span>Generate Missing Tests ({uncoveredGaps.length})</span>
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {/* ─── RISKS TAB ─── */}
                {activeTab === 'risks' && (
                    <div className="tn-app-risks-view">
                        <div className="tn-risks-header">
                            <div>
                                <h4>Security & Business Logic Risk Matrix</h4>
                                <p>Critical boundary gaps flagged for priority verification.</p>
                            </div>
                        </div>

                        <div className="tn-risks-grid">
                            {highRiskCases.map((tc) => {
                                const isCritical = (tc.priority || '').toLowerCase() === 'critical' || (tc.severity || '').toLowerCase() === 'critical';
                                const isHigh = (tc.priority || '').toLowerCase() === 'high';
                                const badgeClass = isCritical ? 'tn-risk-badge--high' : isHigh ? 'tn-risk-badge--high' : 'tn-risk-badge--medium';
                                const cardClass = isCritical || isHigh ? 'tn-risk-card--high' : 'tn-risk-card--medium';
                                const badgeLabel = isCritical ? 'Critical Risk' : isHigh ? 'High Risk' : 'Medium Risk';

                                return (
                                    <div key={tc.id} className={`tn-risk-card ${cardClass}`}>
                                        <div className="tn-risk-card__top">
                                            <span className={`tn-risk-badge ${badgeClass}`}>{badgeLabel}</span>
                                            <span className="tn-risk-cat">{tc.type || 'Security'}</span>
                                            <span
                                                className="tn-risk-linked"
                                                onClick={() => { setSelectedTcId(tc.id); setActiveTab('tests'); }}
                                                style={{ cursor: 'pointer' }}
                                                title={`View ${tc.id}`}
                                            >
                                                Linked: {tc.id} &rarr;
                                            </span>
                                        </div>
                                        <h5>{tc.title}</h5>
                                        <p><strong>Scenario:</strong> {tc.scenario || tc.title}</p>
                                        <p className="text-slate-400 text-xs">
                                            <strong>Validation Target:</strong> {tc.expectedResult || 'Assert strict verification and error boundary handling.'}
                                        </p>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* ─── TRACEABILITY TAB ─── */}
                {activeTab === 'traceability' && (
                    <div className="tn-app-trace-view">
                        <div className="tn-trace-header">
                            <h4>Requirement &rarr; Generated Test Tree</h4>
                            <p>End-to-end bi-directional traceability graph mapping every executable test scenario back to source specification clauses.</p>
                        </div>
                        <div className="tn-trace-tree">
                            {requirementGroups.map((group) => (
                                <div key={group.reqId} className="tn-trace-root" style={{ marginBottom: '24px' }}>
                                    <div className="tn-trace-root__node">
                                        <span className="tn-tc-id">{group.reqId}</span>
                                        <strong>{group.title}</strong>
                                        <span className="tn-trace-status">Source Requirement</span>
                                    </div>
                                    <div className="tn-trace-branches">
                                        {group.tests.map((tc) => (
                                            <div
                                                key={tc.id}
                                                className="tn-trace-leaf"
                                                onClick={() => { setSelectedTcId(tc.id); setActiveTab('tests'); }}
                                                style={{ cursor: 'pointer' }}
                                            >
                                                <span className="tn-trace-leaf__connector" />
                                                <code>{tc.id}: {tc.title}</code>
                                                <TypeBadge type={tc.type} />
                                                <PriorityBadge priority={tc.priority} />
                                                <StatusBadge status={tc.status} />
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* ─── 6. Context-Aware Floating QA Copilot ─── */}
            <QaCopilotDrawer
                isOpen={showAiCopilot}
                onClose={() => setShowAiCopilot(false)}
                onToggle={() => setShowAiCopilot(prev => !prev)}
                showFloatingTrigger={true}
                suite={result}
                testSuiteId={result?._id || result?.id || result?.sessionId || result?.testSuiteId}
                selectedTestCase={selectedTc}
                activeTab={activeTab}
                onAddTestCase={handleCopilotAddTestCase}
                onUpdateTestCase={handleCopilotUpdateTestCase}
                onSwitchTab={(tab) => setActiveTab(tab)}
            />

            {/* ─── 7. AI Insights Review Drawer ─── */}
            {showAiInsightsDrawer && (
                <div className="tn-ai-drawer animate-slide-left">
                    <div className="tn-ai-drawer__header">
                        <div className="tn-ai-drawer__title">
                            <Lightbulb size={18} className="text-teal-400" />
                            <strong>Suite Insights & Gaps</strong>
                        </div>
                        <button className="tn-btn-icon" onClick={() => setShowAiInsightsDrawer(false)}>
                            <X size={16} />
                        </button>
                    </div>

                    <div className="tn-ai-insights-content">
                        <div className="tn-insight-item">
                            <div className="tn-insight-badge">Coverage Gap</div>
                            <h5>Rate limiting is not covered</h5>
                            <p><strong>Why it matters:</strong> Repeated password reset requests allow abuse and brute-force email enumeration.</p>
                            <div className="tn-insight-actions">
                                <button className="tn-app-btn tn-app-btn--primary tn-app-btn--sm" onClick={handleAddMissingTests}>
                                    <Plus size={13} />
                                    <span>Generate Test</span>
                                </button>
                                <button className="tn-app-btn tn-app-btn--secondary tn-app-btn--sm" onClick={() => setShowAiInsightsDrawer(false)}>
                                    Dismiss
                                </button>
                            </div>
                        </div>

                        <div className="tn-insight-item">
                            <div className="tn-insight-badge tn-insight-badge--sec">Security Gap</div>
                            <h5>Token reuse across race conditions</h5>
                            <p><strong>Why it matters:</strong> Concurrent requests before database write completion could redeem token twice.</p>
                            <div className="tn-insight-actions">
                                <button className="tn-app-btn tn-app-btn--primary tn-app-btn--sm" onClick={handleAddMissingTests}>
                                    <Plus size={13} />
                                    <span>Generate Test</span>
                                </button>
                                <button className="tn-app-btn tn-app-btn--secondary tn-app-btn--sm" onClick={() => setShowAiInsightsDrawer(false)}>
                                    Dismiss
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ─── 9. Approve Suite Modal (Portal) ─── */}
            <Modal
                isOpen={showApproveModal}
                onClose={() => setShowApproveModal(false)}
                title="Approve Test Suite"
                icon={<CheckCheck size={20} />}
                size="sm"
                id="approve-suite-modal"
                footer={
                    <>
                        <button type="button" className="tn-app-btn tn-app-btn--secondary" onClick={() => setShowApproveModal(false)}>
                            Cancel
                        </button>
                        <button type="button" className="tn-app-btn tn-app-btn--primary" onClick={handleApproveSuite}>
                            <Check size={14} />
                            <span>Approve Suite</span>
                        </button>
                    </>
                }
            >
                <p className="tn-modal-desc">
                    Approving this test suite will certify all <strong>{totalCount} test cases</strong> for production execution and CI/CD integration.
                </p>
                <div className="tn-approval-summary">
                    <div><span>Total Tests:</span> <strong>{totalCount}</strong></div>
                    <div><span>Requirement:</span> <strong>{normalizeRequirementKey(testCases[0]?.reqId || testCases[0]?.requirementId || 'REQ_REG_001')}</strong></div>
                    <div><span>Coverage:</span> <strong>{coverageConfidence}%</strong></div>
                </div>
            </Modal>

            {/* ─── Unified Test Run Creation Modal ─── */}
            {showRunModal && (
                <NewTestRunModal
                    isOpen={showRunModal}
                    onClose={() => setShowRunModal(false)}
                    initialSuite={result}
                    initialCaseIds={initialExecute && initialTestCaseId ? [initialTestCaseId] : []}
                />
            )}

            {/* ─── 10. Export Modal (Portal) ─── */}
            <Modal
                isOpen={showExportModal}
                onClose={() => setShowExportModal(false)}
                title="Export Test Suite"
                icon={<Download size={18} className="text-teal-400" />}
                size="sm"
                id="export-suite-modal"
                footer={
                    <>
                        <button type="button" className="tn-app-btn tn-app-btn--secondary" onClick={() => setShowExportModal(false)}>
                            Cancel
                        </button>
                        <button
                            type="button"
                            className="tn-app-btn tn-app-btn--primary"
                            onClick={handleExecuteExport}
                            disabled={isExporting}
                            data-testid="download-export-btn"
                        >
                            {isExporting ? <InlineTestSignal size={14} /> : <Download size={14} />}
                            <span>{isExporting ? 'Exporting...' : `Download ${exportFormat.toUpperCase()}`}</span>
                        </button>
                    </>
                }
            >
                <div className="tn-form-group">
                    <label>Export Format</label>
                    <div className="tn-format-pills">
                        {['json', 'csv', 'excel'].map(fmt => (
                            <button
                                key={fmt}
                                type="button"
                                className={`tn-format-pill ${exportFormat === fmt ? 'is-active' : ''}`}
                                onClick={() => setExportFormat(fmt)}
                            >
                                {fmt.toUpperCase()}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="tn-form-group">
                    <label>Included Metadata Fields</label>
                    <div className="tn-check-grid">
                        <label className="tn-check-label">
                            <input
                                type="checkbox"
                                checked={exportOptions.preconditions}
                                onChange={(e) => setExportOptions({ ...exportOptions, preconditions: e.target.checked })}
                            />
                            <span>Preconditions & Test Setup</span>
                        </label>
                        <label className="tn-check-label">
                            <input
                                type="checkbox"
                                checked={exportOptions.steps}
                                onChange={(e) => setExportOptions({ ...exportOptions, steps: e.target.checked })}
                            />
                            <span>Test Steps (Action & Expected)</span>
                        </label>
                        <label className="tn-check-label">
                            <input
                                type="checkbox"
                                checked={exportOptions.expected}
                                onChange={(e) => setExportOptions({ ...exportOptions, expected: e.target.checked })}
                            />
                            <span>Expected Results</span>
                        </label>
                        <label className="tn-check-label">
                            <input
                                type="checkbox"
                                checked={exportOptions.traceability}
                                onChange={(e) => setExportOptions({ ...exportOptions, traceability: e.target.checked })}
                            />
                            <span>Requirement Traceability</span>
                        </label>
                    </div>
                </div>
                {exportError && (
                    <div style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.9)' }}>
                        {exportError}
                    </div>
                )}
            </Modal>

            {/* ─── 11. Share Modal (Portal) ─── */}
            <Modal
                isOpen={showShareModal}
                onClose={() => setShowShareModal(false)}
                title="Share Test Suite"
                icon={<Share2 size={18} className="text-teal-400" />}
                size="sm"
                id="share-suite-modal"
            >
                <div className="tn-form-group">
                    <label htmlFor="share-role-select">Access Role</label>
                    <select
                        id="share-role-select"
                        value={shareRole}
                        onChange={(e) => handleRoleChange(e.target.value)}
                        disabled={isLoadingShare}
                    >
                        <option value="Viewer">Viewer (Read-only)</option>
                        <option value="Reviewer">Reviewer (Approve / Comment)</option>
                        <option value="Editor">Editor (Edit / Regenerate)</option>
                    </select>
                    <span style={{ fontSize: '0.78rem', color: '#8C9494' }}>
                        {shareRole === 'Viewer' && 'Recipients have read-only access to view and export tests.'}
                        {shareRole === 'Reviewer' && 'Recipients can review specifications and certify test cases.'}
                        {shareRole === 'Editor' && 'Recipients can modify test scenarios and suite content.'}
                    </span>
                </div>

                <div className="tn-form-group">
                    <label htmlFor="share-link-input">Shareable Workspace Link</label>
                    {isLoadingShare && !shareUrl ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px', color: 'rgba(255,255,255,0.72)', fontSize: '0.85rem' }}>
                            <InlineTestSignal size={14} />
                            <span>Generating secure share link...</span>
                        </div>
                    ) : (
                        <div className="tn-copy-input-wrap">
                            <input
                                id="share-link-input"
                                type="text"
                                readOnly
                                value={shareUrl || 'Generating link...'}
                                aria-label="Shareable link URL"
                            />
                            <button
                                type="button"
                                className="tn-app-btn tn-app-btn--primary tn-app-btn--sm"
                                onClick={handleCopyShareLink}
                                disabled={!shareUrl || isLoadingShare}
                                title="Copy share link to clipboard"
                                data-testid="copy-share-link-btn"
                            >
                                {copiedLink ? <Check size={13} /> : <Copy size={13} />}
                                <span>{copiedLink ? 'Copied' : 'Copy'}</span>
                            </button>
                        </div>
                    )}
                    {shareError && (
                        <div style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.9)', marginTop: '4px' }}>
                            {shareError}
                        </div>
                    )}
                    {copyError && (
                        <div style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.9)', marginTop: '4px' }}>
                            {copyError}
                        </div>
                    )}
                    <p style={{ margin: 0, fontSize: '0.78rem', color: 'rgba(255,255,255,0.56)' }}>
                        Authorized recipients can open this test suite directly in another browser tab under the assigned role.
                    </p>
                </div>
            </Modal>

            {/* ─── 12. Refine & Regenerate Dock (Docked at bottom for live API) ─── */}
            {isLatest && onRefineRegenerate && (
                <div className="tn-app-refine-dock">
                    <RefineRegeneratePanel
                        onRegenerate={async (refinementData) => {
                            setIsRefineRegenerating(true);
                            try {
                                return await onRefineRegenerate(refinementData);
                            } finally {
                                setIsRefineRegenerating(false);
                            }
                        }}
                        isRegenerating={isRefineRegenerating}
                        testSuiteMetadata={{
                            totalTests: totalCount,
                            hasQuestions: (result?.questions?.length || 0) > 0,
                            assumptions: result?.assumptions || []
                        }}
                    />
                </div>
            )}

            {/* ─── 13. Modals & Drawers: Reject, History, Requirement ─── */}
            <RejectReasonDialog
                isOpen={rejectDialogOpen}
                onClose={() => setRejectDialogOpen(false)}
                onConfirm={handleRejectCase}
                testCase={selectedTc}
            />

            <CaseHistoryDrawer
                isOpen={historyDrawerOpen}
                onClose={() => setHistoryDrawerOpen(false)}
                testCase={selectedTc}
                onRestoreSuccess={handleVersionRestored}
            />

            <RequirementDrawer
                isOpen={reqDrawerOpen}
                onClose={() => setReqDrawerOpen(false)}
                requirementKey={activeReqKey}
                suiteId={resolvedSuiteId}
                suiteCases={testCases}
                onSelectTestCase={(tcId) => {
                    setSelectedTcId(tcId);
                    setIsDetailOpen(true);
                }}
            />
        </div>
    );
};

const ResultsSection = (props) => {
    if (!props.result) {
        return (
            <div className="tn-app-workspace tn-empty-workspace">
                <div className="tn-empty-content">
                    <Layers size={36} className="text-neutral-400" />
                    <h3>No Test Suite Loaded</h3>
                    <p>Enter a requirement specification above to generate a production-ready test suite.</p>
                </div>
            </div>
        );
    }
    return <ResultsSectionContent {...props} />;
};

export default ResultsSection;
