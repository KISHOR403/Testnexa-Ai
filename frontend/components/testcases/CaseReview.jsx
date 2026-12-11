import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
    Check, X, Edit3, RefreshCw, MoreHorizontal, AlertTriangle, HelpCircle,
    FileText, Shield, Zap, AlertCircle, GitBranch, ChevronRight, ChevronDown, ArrowDown,
    RotateCcw, PanelRightOpen, Maximize2, Minimize2, Plus
} from 'lucide-react';
import { caseReviewService } from '../../services/caseReviewService';
import { normalizeRequirementKey } from '../../utils/testSuiteSelectors';
import ApprovalPill from './ApprovalPill';
import CaseEditorPanel from './CaseEditorPanel';
import CaseRegeneratePanel from './CaseRegeneratePanel';
import RejectReasonDialog from './RejectReasonDialog';
import ApproveRemainingDialog from './ApproveRemainingDialog';
import RequirementDrawer from './RequirementDrawer';
import '../../styles/app/CaseReview.css';
import '../../styles/app/SuiteReviewActions.css';

const PRIORITY_RANK = { critical: 0, p0: 0, high: 0, medium: 1, p1: 1, low: 2, p2: 2, trivial: 2 };
const SEVERITY_RANK = { critical: 0, blocker: 0, major: 1, high: 1, medium: 2, minor: 2, trivial: 3, low: 3 };

const CANONICAL_TYPE_FILTERS = [
    { key: 'functional', label: 'Functional' },
    { key: 'negative', label: 'Negative' },
    { key: 'edge', label: 'Edge' },
    { key: 'non_functional', label: 'Non-functional' },
    { key: 'security', label: 'Security' },
    { key: 'api', label: 'API' }
];

function canonicalizeCaseType(tc) {
    const raw = String(tc?.canonicalType || tc?.type || '').toLowerCase().replace(/[\s-]+/g, '_');
    const id = String(tc?.id || tc?.testCaseId || '').toUpperCase();
    if (raw.includes('non_functional') || raw.includes('nonfunctional') || /^TC[_-]?NF/.test(id)) return 'non_functional';
    if (raw.includes('sec') || /^TC[_-]?SEC/.test(id)) return 'security';
    if (raw.includes('api') || /^TC[_-]?API/.test(id)) return 'api';
    if (raw.includes('edge') || /^TC[_-]?EDGE/.test(id)) return 'edge';
    if (raw.includes('neg') || /^TC[_-]?NEG/.test(id)) return 'negative';
    return 'functional';
}

function getNormalizedApprovalStatus(tc) {
    const raw = String(tc?.approval_status || tc?.approvalStatus || '').toLowerCase().trim();
    if (raw === 'approved') return 'approved';
    if (raw === 'rejected') return 'rejected';
    return 'pending';
}

function getTypeDisplayLabel(canonicalType) {
    const match = CANONICAL_TYPE_FILTERS.find(t => t.key === canonicalType);
    return match ? match.label : 'Functional';
}

function getTypeIcon(canonicalType) {
    if (canonicalType === 'security') return Shield;
    if (canonicalType === 'edge') return Zap;
    if (canonicalType === 'negative') return AlertCircle;
    if (canonicalType === 'api') return GitBranch;
    return FileText;
}

const VAGUE_PRECONDITION_UI_RE = /^(?:application|app|system|site|website|software|platform)\s+(?:should\s+be|is)\s+(?:working|running|up|available|online)\.?$|^(?:none|n\/?a)\.?$/i;
const VAGUE_EXPECTED_UI_RE = /^(?:it\s+should\s+work|the\s+system\s+responds?\s+correctly|login\s+should\s+fail|no\s+error\s+should\s+occur|works?\s+as\s+expected|system\s+satisfies\s+the\s+requirement\s+outcome\.?)\.?$/i;

function getTestingMethodLabel(tc, canonicalType) {
    const raw = String(tc?.testingMethod || tc?.testing_method || tc?.method || '').trim().toLowerCase();
    if (raw === 'automated') return 'Automated';
    if (raw === 'api' || canonicalType === 'api') return 'API';
    return 'Manual';
}

function getExecutionOutcomeLabel(tc) {
    const raw = String(tc?.executionStatus || tc?.execution_status || tc?.lastExecutionStatus || '').trim().toLowerCase();
    if (!raw || raw === 'not_executed' || raw === 'not_run' || raw === 'unexecuted') return 'Unexecuted';
    if (raw === 'passed') return 'Passed';
    if (raw === 'failed') return 'Failed';
    if (raw === 'blocked') return 'Blocked';
    if (raw === 'skipped') return 'Skipped';
    if (raw === 'in_progress') return 'In Progress';
    return 'Unexecuted';
}

function deriveCaseCompletenessIndicators(tc) {
    if (Array.isArray(tc?.completenessIndicators) && tc.completenessIndicators.length > 0) {
        return tc.completenessIndicators;
    }
    const indicators = [];
    const preList = Array.isArray(tc?.preconditions)
        ? tc.preconditions.map(p => String(p || '').trim()).filter(p => p && !VAGUE_PRECONDITION_UI_RE.test(p))
        : (typeof tc?.preconditions === 'string' && tc.preconditions.trim() && !VAGUE_PRECONDITION_UI_RE.test(tc.preconditions.trim())
            ? [tc.preconditions.trim()]
            : []);
    if (preList.length === 0) indicators.push('Missing Preconditions');

    const stepsList = Array.isArray(tc?.steps) ? tc.steps : [];
    const structuredData = Array.isArray(tc?.testDataStructured) ? tc.testDataStructured : (Array.isArray(tc?.test_data) ? tc.test_data : []);
    const summaryData = typeof tc?.testData === 'string' ? tc.testData.trim() : '';
    const hasStepData = stepsList.some(s => {
        const ref = typeof s === 'object' ? String(s.testDataReference || s.data || s.testData || '').trim() : '';
        return Boolean(ref && ref !== '<ui_action>');
    });
    const needsData = /\b(enter|type|input|email|password|username|form|payload|json|api|request|boundary|search|filter|submit)\b/i.test(
        `${tc?.title || ''} ${stepsList.map(s => typeof s === 'object' ? s.action : s).join(' ')}`
    );
    if (structuredData.length === 0 && !summaryData && !hasStepData && needsData) {
        indicators.push('Missing Test Data');
    }

    const overallExp = String(tc?.expectedResult || tc?.overallExpectedResult || tc?.expected || '').trim();
    const hasIncompleteSteps = stepsList.length === 0 || stepsList.some(s => {
        if (typeof s !== 'object' || !s) return true;
        const stExp = String(s.expectedResult || s.expected || '').trim();
        return !String(s.action || '').trim() || !stExp || VAGUE_EXPECTED_UI_RE.test(stExp);
    });

    const reqIds = Array.isArray(tc?.requirement_ids) ? tc.requirement_ids.filter(r => r && r !== 'Unlinked') : [];
    const singleReq = tc?.requirementId && tc.requirementId !== 'Unlinked' ? tc.requirementId : null;
    if (reqIds.length === 0 && !singleReq) {
        indicators.push('Unlinked Requirement');
    }

    const isIncomplete = indicators.length > 0 || !overallExp || VAGUE_EXPECTED_UI_RE.test(overallExp) || hasIncompleteSteps || tc?.completenessStatus === 'Needs Review';
    if (isIncomplete) {
        return ['Needs Review', ...indicators];
    }
    return ['Complete'];
}

function CaseSixElementDetail({ tc, suiteSlug, requirementsList, onSelectRequirement }) {
    const canonicalType = canonicalizeCaseType(tc);
    const testingMethod = getTestingMethodLabel(tc, canonicalType);
    const indicators = deriveCaseCompletenessIndicators(tc);
    const preconditions = Array.isArray(tc.preconditions)
        ? tc.preconditions.filter(Boolean)
        : (tc.preconditions ? [String(tc.preconditions)] : []);
    const steps = Array.isArray(tc.steps) ? tc.steps : [];
    const structuredData = Array.isArray(tc.testDataStructured) && tc.testDataStructured.length > 0
        ? tc.testDataStructured
        : (Array.isArray(tc.test_data) ? tc.test_data : []);
    const rawExpected = String(tc.expectedResult || tc.overallExpectedResult || tc.expected || '').trim();
    const reqRefs = Array.isArray(tc.requirementReferences) && tc.requirementReferences.length > 0
        ? tc.requirementReferences
        : (Array.isArray(tc.requirement_ids) && tc.requirement_ids.length > 0
            ? tc.requirement_ids.map(rk => {
                const match = requirementsList.find(r => r.key === rk || r.id === rk);
                return {
                    requirementId: rk,
                    requirementTitle: match?.title || rk,
                    sourceLocation: match?.source_quote || '',
                    traceabilityStatus: rk === 'Unlinked' ? 'Unlinked' : 'Linked'
                };
            })
            : (tc.requirementId && tc.requirementId !== 'Unlinked'
                ? [{ requirementId: tc.requirementId, requirementTitle: tc.requirementId, sourceLocation: '', traceabilityStatus: 'Linked' }]
                : [{ requirementId: 'Unlinked', requirementTitle: 'No originating requirement linked', sourceLocation: '', traceabilityStatus: 'Unlinked' }]));

    return (
        <div className="tn-cr-six-sections" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* 1. Test Case Overview */}
            <section className="tn-cr-section">
                <div className="tn-cr-section__heading">1. Test Case Overview</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', fontSize: '12px', color: 'var(--text-2)', marginBottom: tc.description || tc.rationale ? 6 : 0 }}>
                    <span>Method: <strong style={{ color: 'var(--text-1)' }}>{testingMethod}</strong></span>
                    <span>·</span>
                    <span>Priority: <strong style={{ color: 'var(--text-1)' }}>{tc.priority || 'Medium'}</strong></span>
                    <span>·</span>
                    <span>Severity: <strong style={{ color: 'var(--text-1)' }}>{tc.severity || 'Major'}</strong></span>
                    <span>·</span>
                    <span>Completeness: <strong style={{ color: 'var(--text-1)' }}>{indicators.join(' · ')}</strong></span>
                </div>
                {tc.description && (
                    <p style={{ margin: '4px 0', fontSize: '13px', color: 'var(--text-2)', lineHeight: 1.5 }}>{tc.description}</p>
                )}
                {tc.rationale && (
                    <div className="tn-cr-rationale">
                        <strong>Rationale:</strong> {tc.rationale}
                    </div>
                )}
            </section>

            {/* 2. Preconditions */}
            <section className="tn-cr-section">
                <div className="tn-cr-section__heading">2. Preconditions</div>
                {preconditions.length > 0 ? (
                    <ul className="tn-cr-preconditions-list">
                        {preconditions.map((p, idx) => <li key={idx}>{p}</li>)}
                    </ul>
                ) : (
                    <div className="tn-cr-missing-note">Missing preconditions — edit this case to specify required starting state.</div>
                )}
            </section>

            {/* 3. Test Steps */}
            <section className="tn-cr-section">
                <div className="tn-cr-section__heading">3. Test Steps ({steps.length})</div>
                {steps.length > 0 ? (
                    <div className="tn-cr-steps-table">
                        <div className="tn-cr-steps-table__head">
                            <span>#</span>
                            <span>Action</span>
                            <span>Expected Result</span>
                            <span>Test Data Ref</span>
                        </div>
                        {steps.map((st, idx) => {
                            const isObj = typeof st === 'object' && st !== null;
                            const stepNum = isObj ? (st.stepNumber || st.step || idx + 1) : (idx + 1);
                            const actionText = isObj ? (st.action || st.step || '') : String(st);
                            const dataRef = isObj ? (st.testDataReference || st.data || st.testData || '') : '';
                            const expectedText = isObj ? (st.expectedResult || st.expected || '') : '';
                            return (
                                <div key={idx} className="tn-cr-steps-table__row">
                                    <span className="tn-cr-step__num">{String(stepNum).padStart(2, '0')}</span>
                                    <span className="tn-cr-step__action">{actionText || '—'}</span>
                                    <span className="tn-cr-step__expected">{expectedText || <span className="tn-cr-missing-note">Missing step expected result</span>}</span>
                                    <span className="tn-cr-step__data">{dataRef ? <code>{typeof dataRef === 'string' ? dataRef : JSON.stringify(dataRef)}</code> : '—'}</span>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div className="tn-cr-missing-note">Missing test steps — add at least one actionable step.</div>
                )}
            </section>

            {/* 4. Test Data */}
            <section className="tn-cr-section">
                <div className="tn-cr-section__heading">4. Test Data</div>
                {structuredData.length > 0 ? (
                    <div className="tn-cr-data-list">
                        {structuredData.map((d, dIdx) => (
                            <div key={dIdx} className="tn-cr-data-item">
                                <span style={{ fontWeight: 600, color: 'var(--text-1)' }}>{d.name}:</span>
                                <code>{String(d.value ?? '')}</code>
                                <span className="tn-cr-meta-tag">{d.dataType || 'string'} · {d.classification || 'valid'}</span>
                            </div>
                        ))}
                    </div>
                ) : tc.testData ? (
                    <div style={{ fontSize: '13px', color: 'var(--text-2)' }}>
                        <code>{typeof tc.testData === 'string' ? tc.testData : JSON.stringify(tc.testData)}</code>
                    </div>
                ) : (
                    <div className="tn-cr-missing-note">No test data specified.</div>
                )}
            </section>

            {/* 5. Expected Result */}
            <section className="tn-cr-section">
                <div className="tn-cr-section__heading">5. Expected Result</div>
                {rawExpected ? (
                    <div className="tn-cr-expected-footer" style={{ paddingTop: 0, borderTop: 'none' }}>
                        {rawExpected}
                    </div>
                ) : (
                    <div className="tn-cr-missing-note">Missing overall expected result — needs review.</div>
                )}
            </section>

            {/* 6. Requirement Traceability */}
            <section className="tn-cr-section">
                <div className="tn-cr-section__heading">6. Requirement Traceability</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {reqRefs.map((ref, rIdx) => {
                        const isUnlinked = !ref.requirementId || ref.requirementId === 'Unlinked' || ref.traceabilityStatus === 'Unlinked';
                        const canonicalKey = isUnlinked ? 'Unlinked' : normalizeRequirementKey(String(ref.requirementId), suiteSlug, rIdx + 1);
                        return (
                            <div key={rIdx} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', fontSize: '12px' }}>
                                {isUnlinked ? (
                                    <span className="tn-cr-meta-tag">Unlinked Requirement</span>
                                ) : (
                                    <button
                                        type="button"
                                        className="tn-cr-req-pill"
                                        onClick={() => onSelectRequirement?.(canonicalKey)}
                                    >
                                        {canonicalKey}
                                    </button>
                                )}
                                <span style={{ color: 'var(--text-2)' }}>{ref.requirementTitle || ''}</span>
                                {ref.sourceLocation && (
                                    <span style={{ color: 'var(--text-3)' }}>· {ref.sourceLocation}</span>
                                )}
                                <span className="tn-cr-meta-tag">{isUnlinked ? 'Unlinked' : 'Linked'}</span>
                            </div>
                        );
                    })}
                </div>
            </section>
        </div>
    );
}

/**
 * Shared <CaseReview> Component
 * Single review UI used identically inside both the Workspace Wizard (Stage 4 Review)
 * and TestSuiteDetailPage, consuming GET /api/v1/suites/:id/review.
 */
export const CaseReview = ({
    suiteId,
    reviewData = null,
    fallbackCases = [],
    fallbackRequirements = [],
    suiteSlug = 'SUITE',
    canManage = true,
    headingRef = null,
    headingText = 'Test cases review',
    onRefresh,
    onGenerateMissingTests,
    footerSlot = null
}) => {
    const [localCases, setLocalCases] = useState([]);
    const [activeFilter, setActiveFilter] = useState('all');
    const [focusedCaseId, setFocusedCaseId] = useState(null);
    const [expandedIds, setExpandedIds] = useState(() => new Set());
    const [selectedIds, setSelectedIds] = useState(() => new Set());
    const [panelCaseId, setPanelCaseId] = useState(null);
    const [openAssumptionCaseId, setOpenAssumptionCaseId] = useState(null);
    const [editingCaseId, setEditingCaseId] = useState(null);
    const [isCreatingCase, setIsCreatingCase] = useState(false);
    const [isSavingEdit, setIsSavingEdit] = useState(false);
    const [regeneratingCase, setRegeneratingCase] = useState(null);
    const [regenerateInitialInstruction, setRegenerateInitialInstruction] = useState('');
    const [rejectTargetCase, setRejectTargetCase] = useState(null);
    const [approveBulkOpen, setApproveBulkOpen] = useState(false);
    const [openMoreCaseId, setOpenMoreCaseId] = useState(null);
    const [drawerReqKey, setDrawerReqKey] = useState(null);
    const [shortcutsOpen, setShortcutsOpen] = useState(false);
    const [undoBanner, setUndoBanner] = useState(null); // { count, caseIds }
    const [statusAnnouncement, setStatusAnnouncement] = useState('');
    const [actionError, setActionError] = useState('');
    const [virtualStart, setVirtualStart] = useState(0);

    const cardRefs = useRef(new Map());
    const containerRef = useRef(null);

    const toggleExpand = useCallback((caseId) => {
        setExpandedIds(prev => {
            const next = new Set(prev);
            if (next.has(caseId)) next.delete(caseId);
            else next.add(caseId);
            return next;
        });
    }, []);

    const expandAllCases = useCallback(() => {
        setExpandedIds(new Set(localCases.map(c => c.id)));
    }, [localCases]);

    const collapseAllCases = useCallback(() => {
        setExpandedIds(new Set());
    }, []);

    const toggleSelectCase = useCallback((caseId) => {
        setSelectedIds(prev => {
            const next = new Set(prev);
            if (next.has(caseId)) next.delete(caseId);
            else next.add(caseId);
            return next;
        });
    }, []);

    // Hydrate stable ordered cases from reviewData (preferred) or fallbackCases
    useEffect(() => {
        const raw = Array.isArray(reviewData?.cases) && reviewData.cases.length > 0
            ? reviewData.cases
            : (Array.isArray(fallbackCases) ? fallbackCases : []);

        // Sort risk-first once on intake and attach stable _order so approving never shuffles cards
        const sorted = [...raw]
            .map((tc, idx) => ({ ...tc, _origIdx: idx }))
            .sort((a, b) => {
                const pa = PRIORITY_RANK[String(a.priority || 'medium').toLowerCase()] ?? 1;
                const pb = PRIORITY_RANK[String(b.priority || 'medium').toLowerCase()] ?? 1;
                if (pa !== pb) return pa - pb;
                const sa = SEVERITY_RANK[String(a.severity || 'major').toLowerCase()] ?? 1;
                const sb = SEVERITY_RANK[String(b.severity || 'major').toLowerCase()] ?? 1;
                if (sa !== sb) return sa - sb;
                return a._origIdx - b._origIdx;
            })
            .map((tc, stableIdx) => ({
                ...tc,
                _stableOrder: stableIdx,
                canonicalType: canonicalizeCaseType(tc),
                approval_status: getNormalizedApprovalStatus(tc)
            }));

        setLocalCases(sorted);
        setFocusedCaseId(prev => {
            if (prev && sorted.some(c => c.id === prev)) return prev;
            return sorted[0]?.id || null;
        });
    }, [reviewData, fallbackCases]);

    const requirementsList = useMemo(() => {
        const sourceReqs = Array.isArray(reviewData?.requirements) && reviewData.requirements.length > 0
            ? reviewData.requirements
            : (Array.isArray(fallbackRequirements) ? fallbackRequirements : []);
        return sourceReqs.map((r, idx) => ({
            ...r,
            key: normalizeRequirementKey(r.key || r.id || '', suiteSlug, idx + 1)
        }));
    }, [reviewData?.requirements, fallbackRequirements, suiteSlug]);

    // Authoritative counts: prefer shared endpoint metrics, staying synchronized after optimistic actions
    const counts = useMemo(() => {
        const total = localCases.length;
        const approved = localCases.filter(c => getNormalizedApprovalStatus(c) === 'approved').length;
        const rejected = localCases.filter(c => getNormalizedApprovalStatus(c) === 'rejected').length;
        const pending = total - approved - rejected;

        const byType = {};
        CANONICAL_TYPE_FILTERS.forEach(t => { byType[t.key] = 0; });
        localCases.forEach(c => {
            const ct = canonicalizeCaseType(c);
            byType[ct] = (byType[ct] || 0) + 1;
        });

        const srv = reviewData?.metrics;
        // If localCases matches server total and has same decided count, align strictly with srv
        const srvTotal = srv?.totalCount ?? srv?.total;
        if (srv && srvTotal === total && (srv.approvedCount ?? srv.approved) === approved && (srv.rejectedCount ?? srv.rejected) === rejected) {
            return {
                total: srvTotal,
                pending: srv.pendingCount ?? srv.pending ?? pending,
                approved: srv.approvedCount ?? srv.approved ?? approved,
                rejected: srv.rejectedCount ?? srv.rejected ?? rejected,
                byType
            };
        }

        return { total, pending, approved, rejected, byType };
    }, [localCases, reviewData?.metrics]);

    const pendingCases = useMemo(
        () => localCases.filter(c => getNormalizedApprovalStatus(c) === 'pending'),
        [localCases]
    );

    const filterChips = useMemo(() => {
        const statusChips = [
            { id: 'all', label: 'All', count: counts.total },
            { id: 'pending', label: 'Pending', count: counts.pending },
            { id: 'approved', label: 'Approved', count: counts.approved },
            { id: 'rejected', label: 'Rejected', count: counts.rejected }
        ];
        const typeChips = CANONICAL_TYPE_FILTERS.map(t => ({
            id: `type:${t.key}`,
            label: t.label,
            count: counts.byType[t.key] || 0
        }));
        return [...statusChips, ...typeChips];
    }, [counts]);

    const filteredCases = useMemo(() => {
        return localCases.filter(tc => {
            if (activeFilter === 'all') return true;
            const st = getNormalizedApprovalStatus(tc);
            if (activeFilter === 'pending') return st === 'pending';
            if (activeFilter === 'approved') return st === 'approved';
            if (activeFilter === 'rejected') return st === 'rejected';
            if (activeFilter.startsWith('type:')) {
                const targetType = activeFilter.slice(5);
                return canonicalizeCaseType(tc) === targetType;
            }
            return true;
        });
    }, [localCases, activeFilter]);

    // Group filtered cases by requirement while preserving stable order + window virtualization > 50 cases
    const VIRTUAL_LIMIT = 50;
    const isVirtualized = filteredCases.length > VIRTUAL_LIMIT;
    const safeVirtualStart = isVirtualized
        ? Math.max(0, Math.min(virtualStart, Math.max(0, filteredCases.length - VIRTUAL_LIMIT)))
        : 0;
    const visibleFilteredCases = useMemo(() => {
        if (!isVirtualized) return filteredCases;
        return filteredCases.slice(safeVirtualStart, safeVirtualStart + VIRTUAL_LIMIT);
    }, [filteredCases, isVirtualized, safeVirtualStart]);

    const suiteAssumptionsList = useMemo(() => {
        const raw = reviewData?.suite?.assumptions;
        return Array.isArray(raw) ? raw : [];
    }, [reviewData?.suite?.assumptions]);

    const requirementGroups = useMemo(() => {
        const byReqKey = new Map();
        const orderKeys = [];

        requirementsList.forEach(req => {
            if (!byReqKey.has(req.key)) {
                byReqKey.set(req.key, {
                    requirement: req,
                    allMatched: [],
                    filteredMatched: []
                });
                orderKeys.push(req.key);
            }
        });

        const unlinkedAll = [];
        const unlinkedFiltered = [];
        const visibleIds = new Set(visibleFilteredCases.map(c => c.id));

        const matchCaseReqs = (tc) => {
            const rawIds = Array.isArray(tc.requirement_ids) && tc.requirement_ids.length > 0
                ? tc.requirement_ids
                : (tc.requirementId ? [tc.requirementId] : (tc.reqId ? [tc.reqId] : []));
            return rawIds
                .filter(Boolean)
                .map((k, idx) => normalizeRequirementKey(String(k), suiteSlug, idx + 1));
        };

        localCases.forEach(tc => {
            const keys = matchCaseReqs(tc);
            const matchedAnyKnown = keys.filter(k => byReqKey.has(k));
            if (matchedAnyKnown.length === 0) {
                if (keys.length > 0 && requirementsList.length === 0) {
                    const fallbackKey = keys[0];
                    if (!byReqKey.has(fallbackKey)) {
                        byReqKey.set(fallbackKey, {
                            requirement: {
                                id: fallbackKey,
                                key: fallbackKey,
                                title: fallbackKey,
                                source: 'extracted'
                            },
                            allMatched: [],
                            filteredMatched: []
                        });
                        orderKeys.push(fallbackKey);
                    }
                    const grp = byReqKey.get(fallbackKey);
                    grp.allMatched.push(tc);
                    if (visibleIds.has(tc.id)) grp.filteredMatched.push(tc);
                } else {
                    unlinkedAll.push(tc);
                    if (visibleIds.has(tc.id)) unlinkedFiltered.push(tc);
                }
                return;
            }
            matchedAnyKnown.forEach(k => {
                const grp = byReqKey.get(k);
                grp.allMatched.push(tc);
                if (visibleIds.has(tc.id)) grp.filteredMatched.push(tc);
            });
        });

        const groups = orderKeys
            .map(k => byReqKey.get(k))
            .filter(g => (activeFilter === 'all' && !isVirtualized) || g.filteredMatched.length > 0);

        if (unlinkedFiltered.length > 0 || (activeFilter === 'all' && !isVirtualized && unlinkedAll.length > 0)) {
            groups.push({
                requirement: {
                    id: 'UNLINKED',
                    key: 'UNLINKED',
                    title: 'Unlinked test cases',
                    source: 'manual',
                    isUnlinkedBucket: true
                },
                allMatched: unlinkedAll,
                filteredMatched: unlinkedFiltered
            });
        }

        return groups;
    }, [requirementsList, localCases, visibleFilteredCases, activeFilter, isVirtualized, suiteSlug]);

    const coverageReport = reviewData?.coverageReport || null;
    const uncoveredList = Array.isArray(coverageReport?.uncovered) ? coverageReport.uncovered : [];

    const setCardRef = useCallback((caseId) => (el) => {
        if (el) cardRefs.current.set(caseId, el);
        else cardRefs.current.delete(caseId);
    }, []);

    const focusCaseCard = useCallback((caseId) => {
        if (!caseId) return;
        setFocusedCaseId(caseId);
        requestAnimationFrame(() => {
            const el = cardRefs.current.get(caseId);
            el?.focus();
        });
    }, []);

    const focusNextPendingAfter = useCallback((approvedCaseId) => {
        const idx = localCases.findIndex(c => c.id === approvedCaseId);
        const after = localCases.slice(idx + 1).find(c => getNormalizedApprovalStatus(c) === 'pending');
        const before = localCases.slice(0, Math.max(0, idx)).find(c => getNormalizedApprovalStatus(c) === 'pending');
        const nextPending = after || before;
        if (nextPending) {
            focusCaseCard(nextPending.id);
        }
    }, [localCases, focusCaseCard]);

    // ─── Approval / Reject / Edit / Regenerate Actions ───
    const handleApproveCase = useCallback(async (tc) => {
        if (!tc || !canManage) return;
        const currentStatus = getNormalizedApprovalStatus(tc);
        const version = tc.version || 1;
        setActionError('');

        if (currentStatus === 'approved') {
            setLocalCases(prev => prev.map(c => c.id === tc.id ? { ...c, approval_status: 'pending' } : c));
            try {
                const res = await caseReviewService.resetApproval(tc.id, version);
                const updated = res?.data || res;
                if (updated?.id) {
                    setLocalCases(prev => prev.map(c => c.id === tc.id ? { ...c, ...updated, approval_status: 'pending' } : c));
                }
                setStatusAnnouncement(`Approval reset for ${tc.id}.`);
                onRefresh?.();
            } catch (err) {
                setLocalCases(prev => prev.map(c => c.id === tc.id ? tc : c));
                setActionError(err.message || 'Could not reset approval.');
            }
            return;
        }

        // Optimistic approve -> keep card position stable -> move focus to next pending case
        setLocalCases(prev => prev.map(c => c.id === tc.id ? { ...c, approval_status: 'approved' } : c));
        setStatusAnnouncement(`Approved ${tc.id}.`);
        focusNextPendingAfter(tc.id);

        try {
            const res = await caseReviewService.approveCase(tc.id, version);
            const updated = res?.data || res;
            if (updated?.id) {
                setLocalCases(prev => prev.map(c => c.id === tc.id ? { ...c, ...updated, approval_status: 'approved' } : c));
            }
            onRefresh?.();
        } catch (err) {
            setLocalCases(prev => prev.map(c => c.id === tc.id ? tc : c));
            setActionError(err.status === 409 ? 'Case changed on server. Refreshing review.' : (err.message || 'Could not approve test case.'));
        }
    }, [canManage, focusNextPendingAfter, onRefresh]);

    const handleConfirmReject = useCallback(async (reason) => {
        if (!rejectTargetCase || !canManage) return;
        const tc = rejectTargetCase;
        const res = await caseReviewService.rejectCase(tc.id, tc.version || 1, reason);
        const updated = res?.data || res;
        setLocalCases(prev => prev.map(c => c.id === tc.id ? {
            ...c,
            ...(updated || {}),
            approval_status: 'rejected',
            rejected_reason: reason
        } : c));
        setStatusAnnouncement(`Rejected ${tc.id}.`);
        focusNextPendingAfter(tc.id);
        onRefresh?.();
    }, [rejectTargetCase, canManage, focusNextPendingAfter, onRefresh]);

    const handleConfirmBulkApprove = useCallback(async ({ caseIds, expectedCount }) => {
        if (!suiteId || !canManage) return;
        await caseReviewService.approveRemaining(suiteId, { caseIds, expectedCount });
        const approvedSet = new Set(caseIds);
        setLocalCases(prev => prev.map(c => approvedSet.has(c.id) ? { ...c, approval_status: 'approved' } : c));
        setUndoBanner({ count: caseIds.length, caseIds });
        setStatusAnnouncement(`${caseIds.length} approved.`);
        onRefresh?.();
    }, [suiteId, canManage, onRefresh]);

    const handleUndoBulkApprove = useCallback(async () => {
        if (!undoBanner?.caseIds?.length) return;
        const idsToRevert = undoBanner.caseIds;
        try {
            await caseReviewService.undoApproval({ caseIds: idsToRevert });
            const setIds = new Set(idsToRevert);
            setLocalCases(prev => prev.map(c => setIds.has(c.id) ? { ...c, approval_status: 'pending' } : c));
            setStatusAnnouncement(`Undid approval for ${idsToRevert.length} test cases.`);
            setUndoBanner(null);
            onRefresh?.();
        } catch (err) {
            setActionError(err.message || 'Could not undo approvals.');
        }
    }, [undoBanner, onRefresh]);

    const handleCreateCase = useCallback(async (payload) => {
        if (!suiteId) return;
        setIsSavingEdit(true);
        setActionError('');
        try {
            const created = await caseReviewService.createCase(suiteId, payload);
            const caseObj = created?.data || created;
            if (caseObj?.id) {
                setLocalCases(prev => [...prev, caseObj]);
                setFocusedCaseId(caseObj.id);
                setExpandedIds(prev => new Set([...prev, caseObj.id]));
                setStatusAnnouncement(`Created ${caseObj.id}.`);
            }
            setIsCreatingCase(false);
            onRefresh?.();
        } catch (err) {
            setActionError(err.message || 'Could not create test case.');
            throw err;
        } finally {
            setIsSavingEdit(false);
        }
    }, [suiteId, onRefresh]);

    const handleSaveEdit = useCallback(async (payload) => {
        const target = localCases.find(c => c.id === (payload.id || editingCaseId));
        if (!target) return;
        setIsSavingEdit(true);
        setActionError('');
        try {
            const res = await caseReviewService.updateCase(target.id, payload, {
                version: target.version || 1,
                confirmUnlinked: payload.confirmUnlinked
            });
            const updated = res?.data || res;
            setLocalCases(prev => prev.map(c => c.id === target.id ? {
                ...c,
                ...(updated || payload),
                approval_status: updated?.approval_status ?? c.approval_status
            } : c));
            setEditingCaseId(null);
            setStatusAnnouncement(`Updated ${target.id}.`);
            onRefresh?.();
        } catch (err) {
            setActionError(err.message || 'Could not save test case edits.');
            throw err;
        } finally {
            setIsSavingEdit(false);
        }
    }, [localCases, editingCaseId, onRefresh]);

    const handleApplyRegenerate = useCallback((applied) => {
        const updated = applied?.data || applied;
        if (!updated?.id) return;
        setLocalCases(prev => prev.map(c => c.id === updated.id ? {
            ...c,
            ...updated,
            approval_status: 'pending'
        } : c));
        setRegeneratingCase(null);
        setStatusAnnouncement(`Regenerated ${updated.id}.`);
        onRefresh?.();
    }, [onRefresh]);

    // ─── Keyboard Shortcuts: A Approve, R Reject, E Edit, G Regenerate, J/K Next/Prev, ? Popover ───
    useEffect(() => {
        const handleKeyDown = (e) => {
            const tag = e.target?.tagName?.toLowerCase();
            if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) {
                return;
            }
            if (rejectTargetCase || approveBulkOpen || regeneratingCase || drawerReqKey || editingCaseId) {
                if (e.key === 'Escape') {
                    setShortcutsOpen(false);
                    setOpenMoreCaseId(null);
                }
                return;
            }
            if (e.ctrlKey || e.metaKey || e.altKey) return;

            const activeIdx = filteredCases.findIndex(c => c.id === focusedCaseId);
            const activeCase = activeIdx >= 0 ? filteredCases[activeIdx] : filteredCases[0];

            const k = e.key.toLowerCase();
            if (k === '?') {
                e.preventDefault();
                setShortcutsOpen(prev => !prev);
            } else if (e.key === ' ' && activeCase) {
                if (tag === 'button' || tag === 'a') return;
                e.preventDefault();
                toggleExpand(activeCase.id);
            } else if (e.key === 'Enter' && activeCase) {
                if (tag === 'button' || tag === 'a') return;
                e.preventDefault();
                setPanelCaseId(activeCase.id);
            } else if (e.key === 'Escape') {
                setPanelCaseId(null);
                setOpenAssumptionCaseId(null);
                setShortcutsOpen(false);
                setOpenMoreCaseId(null);
            } else if (k === 'j') {
                if (filteredCases.length === 0) return;
                e.preventDefault();
                const nextIdx = activeIdx < filteredCases.length - 1 ? activeIdx + 1 : 0;
                focusCaseCard(filteredCases[nextIdx].id);
            } else if (k === 'k') {
                if (filteredCases.length === 0) return;
                e.preventDefault();
                const prevIdx = activeIdx > 0 ? activeIdx - 1 : filteredCases.length - 1;
                focusCaseCard(filteredCases[prevIdx].id);
            } else if (k === 'a' && activeCase && canManage) {
                e.preventDefault();
                handleApproveCase(activeCase);
            } else if (k === 'r' && activeCase && canManage) {
                e.preventDefault();
                setRejectTargetCase(activeCase);
            } else if (k === 'e' && activeCase && canManage) {
                e.preventDefault();
                setEditingCaseId(activeCase.id);
            } else if (k === 'g' && activeCase && canManage) {
                e.preventDefault();
                setRegenerateInitialInstruction('');
                setRegeneratingCase(activeCase);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [
        filteredCases,
        focusedCaseId,
        canManage,
        rejectTargetCase,
        approveBulkOpen,
        regeneratingCase,
        drawerReqKey,
        editingCaseId,
        focusCaseCard,
        handleApproveCase,
        toggleExpand
    ]);

    const activeCaseForMobile = useMemo(() => {
        return filteredCases.find(c => c.id === focusedCaseId) || filteredCases[0] || null;
    }, [filteredCases, focusedCaseId]);

    const handleNextCase = () => {
        if (filteredCases.length === 0) return;
        const idx = filteredCases.findIndex(c => c.id === activeCaseForMobile?.id);
        const nextIdx = idx < filteredCases.length - 1 ? idx + 1 : 0;
        focusCaseCard(filteredCases[nextIdx].id);
    };

    return (
        <section ref={containerRef} className="tn-case-review" aria-label="Test cases review">
            {/* Screen-reader live region for review updates & generation completion */}
            <div className="tn-cr-sr-only" aria-live="polite" role="status">
                {statusAnnouncement}
            </div>

            {/* 1. Header: Counts (Total, Pending, Approved, Rejected) + Approve all N pending + ? */}
            <div className="tn-cr-header">
                <div className="tn-cr-header__left">
                    <h2 ref={headingRef} tabIndex={-1} className="tn-cr-heading">
                        {headingText}
                    </h2>
                    <div className="tn-cr-counts" aria-label="Review metrics summary">
                        <span className="tn-cr-stat-pill" data-metric="total">
                            Total <strong>{counts.total}</strong>
                        </span>
                        <span className="tn-cr-stat-pill" data-metric="pending">
                            Pending <strong>{counts.pending}</strong>
                        </span>
                        <span className="tn-cr-stat-pill" data-metric="approved">
                            Approved <strong>{counts.approved}</strong>
                        </span>
                        <span className="tn-cr-stat-pill" data-metric="rejected">
                            Rejected <strong>{counts.rejected}</strong>
                        </span>
                    </div>
                </div>

                <div className="tn-cr-header__right">
                    {canManage && (
                        <button
                            type="button"
                            className="tn-cr-btn tn-cr-btn--primary"
                            disabled={counts.pending === 0}
                            onClick={() => setApproveBulkOpen(true)}
                        >
                            <Check size={14} />
                            <span>Approve {counts.pending} pending</span>
                        </button>
                    )}

                    <button
                        type="button"
                        className="tn-cr-btn tn-cr-btn--icon"
                        aria-label="Keyboard shortcuts"
                        aria-expanded={shortcutsOpen}
                        aria-haspopup="dialog"
                        onClick={() => setShortcutsOpen(prev => !prev)}
                        title="Keyboard shortcuts (?)"
                    >
                        <HelpCircle size={15} />
                    </button>

                    {shortcutsOpen && (
                        <div className="tn-cr-shortcuts-popover" role="dialog" aria-label="Review keyboard shortcuts">
                            <div className="tn-cr-shortcuts-popover__header">
                                <span>Keyboard shortcuts</span>
                                <button
                                    type="button"
                                    className="tn-cr-btn tn-cr-btn--icon"
                                    style={{ minHeight: 26, minWidth: 26, padding: 2 }}
                                    onClick={() => setShortcutsOpen(false)}
                                    aria-label="Close shortcuts"
                                >
                                    <X size={13} />
                                </button>
                            </div>
                            <ul className="tn-cr-shortcuts-list">
                                <li className="tn-cr-shortcuts-row"><span>Expand / collapse row</span><kbd className="tn-cr-kbd">Space</kbd></li>
                                <li className="tn-cr-shortcuts-row"><span>Open side panel</span><kbd className="tn-cr-kbd">Enter</kbd></li>
                                <li className="tn-cr-shortcuts-row"><span>Approve focused case</span><kbd className="tn-cr-kbd">A</kbd></li>
                                <li className="tn-cr-shortcuts-row"><span>Reject with reason</span><kbd className="tn-cr-kbd">R</kbd></li>
                                <li className="tn-cr-shortcuts-row"><span>Edit test case</span><kbd className="tn-cr-kbd">E</kbd></li>
                                <li className="tn-cr-shortcuts-row"><span>Regenerate (diff)</span><kbd className="tn-cr-kbd">G</kbd></li>
                                <li className="tn-cr-shortcuts-row"><span>Next case</span><kbd className="tn-cr-kbd">J</kbd></li>
                                <li className="tn-cr-shortcuts-row"><span>Previous case</span><kbd className="tn-cr-kbd">K</kbd></li>
                                <li className="tn-cr-shortcuts-row"><span>Toggle this help</span><kbd className="tn-cr-kbd">?</kbd></li>
                            </ul>
                        </div>
                    )}
                </div>
            </div>

            {actionError && (
                <div className="tn-cr-banner" role="alert">
                    <div className="tn-cr-banner__content">
                        <AlertTriangle size={16} />
                        <span>{actionError}</span>
                    </div>
                    <button type="button" className="tn-cr-btn" onClick={() => setActionError('')}>Dismiss</button>
                </div>
            )}

            {/* Undo Banner after bulk approval */}
            {undoBanner && (
                <div className="tn-cr-banner" role="status">
                    <div className="tn-cr-banner__content">
                        <Check size={16} />
                        <span><strong>{undoBanner.count} approved.</strong> Approvals recorded against current case versions.</span>
                    </div>
                    <button type="button" className="tn-cr-btn" onClick={handleUndoBulkApprove}>
                        <RotateCcw size={13} />
                        <span>Undo</span>
                    </button>
                </div>
            )}

            {/* 2. Gaps Banner for Uncovered Requirements / Acceptance Criteria */}
            {uncoveredList.length > 0 && (
                <div className="tn-cr-banner" role="region" aria-label="Coverage gaps">
                    <div className="tn-cr-banner__content">
                        <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                        <div>
                            <div>
                                <strong>Gaps:</strong> {uncoveredList.length} requirement(s) or acceptance criteria have zero linked cases.
                            </div>
                            <div className="tn-cr-banner__meta">
                                {uncoveredList.map(u => `${normalizeRequirementKey(u.key || u.id, suiteSlug)} (${u.title})`).join(' · ')}
                            </div>
                        </div>
                    </div>
                    {onGenerateMissingTests && canManage && (
                        <button
                            type="button"
                            className="tn-cr-btn tn-cr-btn--primary"
                            onClick={() => onGenerateMissingTests(uncoveredList)}
                        >
                            <RefreshCw size={13} />
                            <span>Generate missing tests</span>
                        </button>
                    )}
                </div>
            )}

            {/* 3. Filter Chips + Expand/Collapse Toolbar */}
            <div className="tn-cr-toolbar">
                <div className="tn-cr-filters-wrap" style={{ flex: 1 }}>
                    <div className="tn-cr-filters" role="tablist" aria-label="Filter test cases">
                        {filterChips.map(chip => (
                            <button
                                key={chip.id}
                                type="button"
                                role="tab"
                                aria-selected={activeFilter === chip.id}
                                className={`tn-cr-chip ${activeFilter === chip.id ? 'is-active' : ''}`}
                                onClick={() => {
                                    setActiveFilter(chip.id);
                                    setVirtualStart(0);
                                }}
                            >
                                <span>{chip.label}</span>
                                <span>({chip.count})</span>
                            </button>
                        ))}
                    </div>
                </div>

                {filteredCases.length > 0 && (
                    <div className="tn-cr-expand-controls">
                        {suiteId && canManage && (
                            <button
                                type="button"
                                className="tn-cr-btn"
                                onClick={() => setIsCreatingCase(true)}
                                title="Create new manual test case"
                            >
                                <Plus size={12} />
                                <span>New test case</span>
                            </button>
                        )}
                        <button
                            type="button"
                            className="tn-cr-btn"
                            onClick={expandAllCases}
                            title="Expand all cases"
                        >
                            <Maximize2 size={12} />
                            <span>Expand all</span>
                        </button>
                        <button
                            type="button"
                            className="tn-cr-btn"
                            onClick={collapseAllCases}
                            title="Collapse all cases"
                        >
                            <Minimize2 size={12} />
                            <span>Collapse all</span>
                        </button>
                    </div>
                )}
            </div>

            {isCreatingCase && (
                <div style={{ marginBottom: '12px' }}>
                    <CaseEditorPanel
                        mode="create"
                        suiteRequirements={requirementsList}
                        isSaving={isSavingEdit}
                        onSave={handleCreateCase}
                        onCancel={() => setIsCreatingCase(false)}
                    />
                </div>
            )}

            {isVirtualized && (
                <div className="tn-cr-virtual-bar" role="region" aria-label="Virtualized window controls">
                    <span>
                        Showing {safeVirtualStart + 1}–{Math.min(filteredCases.length, safeVirtualStart + VIRTUAL_LIMIT)} of {filteredCases.length} cases
                    </span>
                    <div style={{ display: 'flex', gap: '6px' }}>
                        <button
                            type="button"
                            className="tn-cr-btn"
                            disabled={safeVirtualStart === 0}
                            onClick={() => setVirtualStart(s => Math.max(0, s - VIRTUAL_LIMIT))}
                        >
                            Previous 50
                        </button>
                        <button
                            type="button"
                            className="tn-cr-btn"
                            disabled={safeVirtualStart + VIRTUAL_LIMIT >= filteredCases.length}
                            onClick={() => setVirtualStart(s => Math.min(Math.max(0, filteredCases.length - VIRTUAL_LIMIT), s + VIRTUAL_LIMIT))}
                        >
                            Next 50
                        </button>
                    </div>
                </div>
            )}

            {/* 4. Split Workspace: Compact List + Side Detail Panel */}
            {filteredCases.length === 0 ? (
                <div className="tn-cr-banner">
                    <span>No test cases match the selected filter.</span>
                    {activeFilter !== 'all' && (
                        <button type="button" className="tn-cr-btn" onClick={() => setActiveFilter('all')}>
                            Show all ({counts.total})
                        </button>
                    )}
                </div>
            ) : (
                <div className={`tn-cr-workspace ${panelCaseId ? 'has-panel' : ''}`}>
                    <div className="tn-cr-list-col">
                        <div className="tn-cr-groups">
                            {requirementGroups.map(group => {
                                const req = group.requirement;
                                const totalForReq = group.allMatched.length;
                                const approvedForReq = group.allMatched.filter(c => getNormalizedApprovalStatus(c) === 'approved').length;

                                return (
                                    <div key={req.key} className="tn-cr-group">
                                        <div className="tn-cr-group-header">
                                            <div className="tn-cr-group-header__left">
                                                {req.isUnlinkedBucket ? (
                                                    <span className="tn-cr-req-pill">UNLINKED</span>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        className="tn-cr-req-pill"
                                                        onClick={() => setDrawerReqKey(req.key)}
                                                        title="Inspect requirement details"
                                                    >
                                                        <span>{req.key}</span>
                                                        <ChevronRight size={12} />
                                                    </button>
                                                )}
                                                <span className="tn-cr-group-title">{req.title}</span>
                                                {req.source && !req.isUnlinkedBucket && (
                                                    <span className="tn-cr-source-tag">
                                                        {req.source === 'inferred' ? 'Inferred' : req.source === 'manual' ? 'Manual' : 'Extracted'}
                                                    </span>
                                                )}
                                            </div>
                                            <span className="tn-cr-group-coverage">
                                                {totalForReq === 0
                                                    ? '0 cases — gap'
                                                    : `${totalForReq} ${totalForReq === 1 ? 'case' : 'cases'} · ${approvedForReq} approved`}
                                            </span>
                                        </div>

                                        {group.filteredMatched.map(tc => {
                                            const approvalStatus = getNormalizedApprovalStatus(tc);
                                            const isApproved = approvalStatus === 'approved';
                                            const isRejected = approvalStatus === 'rejected';
                                            const isFocused = focusedCaseId === tc.id;
                                            const isExpanded = expandedIds.has(tc.id) || editingCaseId === tc.id;
                                            const isEditing = editingCaseId === tc.id;
                                            const showCardActions = (isFocused || isExpanded) && canManage && !isEditing;
                                            const canonicalType = canonicalizeCaseType(tc);
                                            const TypeIcon = getTypeIcon(canonicalType);
                                            const methodLabel = getTestingMethodLabel(tc, canonicalType);
                                            const execOutcomeLabel = getExecutionOutcomeLabel(tc);
                                            const completenessTags = deriveCaseCompletenessIndicators(tc);
                                            const primaryIncompleteTag = completenessTags[0] === 'Needs Review'
                                                ? (completenessTags[1] || 'Needs Review')
                                                : null;
                                            const reqKeys = Array.isArray(tc.requirement_ids) && tc.requirement_ids.length > 0
                                                ? tc.requirement_ids.filter(rk => rk && rk !== 'Unlinked')
                                                : (tc.requirementId && tc.requirementId !== 'Unlinked'
                                                    ? [tc.requirementId]
                                                    : (tc.reqId && tc.reqId !== 'Unlinked' ? [tc.reqId] : []));
                                            const caseAssumptionIds = Array.isArray(tc.assumptionIds) ? tc.assumptionIds : [];
                                            const matchedAssumptions = caseAssumptionIds.map(aid =>
                                                suiteAssumptionsList.find(a => String(a.id) === String(aid)) || { id: aid, text: aid, reason: '' }
                                            );

                                            return (
                                                <article
                                                    key={`${req.key}:${tc.id}`}
                                                    ref={setCardRef(tc.id)}
                                                    tabIndex={0}
                                                    data-case-id={tc.id}
                                                    data-expanded={isExpanded ? 'true' : 'false'}
                                                    onFocus={() => setFocusedCaseId(tc.id)}
                                                    onClick={() => {
                                                        setFocusedCaseId(tc.id);
                                                        toggleExpand(tc.id);
                                                    }}
                                                    onDoubleClick={(e) => {
                                                        e.stopPropagation();
                                                        setFocusedCaseId(tc.id);
                                                        setPanelCaseId(tc.id);
                                                    }}
                                                    className={`tn-cr-card ${isExpanded ? 'is-expanded' : ''} ${isApproved ? 'is-approved' : ''} ${isRejected ? 'is-rejected' : ''} ${isFocused ? 'is-focused' : ''}`}
                                                >
                                                    {/* Compact Row Header: ID, title, category, priority, testing method, review status, execution outcome, completeness indicator */}
                                                    <div className="tn-cr-compact-row">
                                                        <input
                                                            type="checkbox"
                                                            className="tn-cr-checkbox"
                                                            checked={selectedIds.has(tc.id)}
                                                            aria-label={`Select ${tc.id}`}
                                                            onClick={(e) => e.stopPropagation()}
                                                            onChange={() => toggleSelectCase(tc.id)}
                                                        />
                                                        {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                                                        <span className="tn-cr-case-id">{tc.id}</span>
                                                        <span className="tn-cr-row-title">{tc.title}</span>
                                                        <span className="tn-cr-meta-tag" title={`Category: ${getTypeDisplayLabel(canonicalType)}`}>
                                                            <TypeIcon size={11} />
                                                            <span>{getTypeDisplayLabel(canonicalType)}</span>
                                                        </span>
                                                        <span className={`tn-cr-meta-tag ${String(tc.priority).toLowerCase() === 'high' ? 'tn-cr-meta-tag--high' : ''}`}>
                                                            {tc.priority || 'Medium'}
                                                        </span>
                                                        <span className="tn-cr-meta-tag" title={`Testing method: ${methodLabel}`}>
                                                            {methodLabel}
                                                        </span>
                                                        <ApprovalPill status={approvalStatus} staleReason={tc.stale_reason} size="sm" />
                                                        <span className="tn-cr-meta-tag" title={`Execution outcome: ${execOutcomeLabel}`}>
                                                            {execOutcomeLabel}
                                                        </span>
                                                        {primaryIncompleteTag && (
                                                            <span
                                                                className="tn-cr-meta-tag tn-cr-meta-tag--warn"
                                                                title={`Completeness check: ${completenessTags.join(', ')}`}
                                                            >
                                                                {primaryIncompleteTag}
                                                            </span>
                                                        )}
                                                        {tc.thresholdNotSpecified && (
                                                            <span className="tn-cr-meta-tag" title="Threshold not specified in requirement">
                                                                threshold not specified
                                                            </span>
                                                        )}
                                                        {matchedAssumptions.length > 0 && (
                                                            <span className="tn-cr-assumption-wrap" onClick={e => e.stopPropagation()}>
                                                                <button
                                                                    type="button"
                                                                    className="tn-cr-assumption-btn"
                                                                    aria-expanded={openAssumptionCaseId === tc.id}
                                                                    onClick={() => setOpenAssumptionCaseId(prev => prev === tc.id ? null : tc.id)}
                                                                >
                                                                    <span>Assumption</span>
                                                                </button>
                                                                {openAssumptionCaseId === tc.id && (
                                                                    <div className="tn-cr-assumption-popover" role="dialog" aria-label="Case assumptions">
                                                                        {matchedAssumptions.map(asm => (
                                                                            <div key={asm.id} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                                                <strong style={{ fontSize: '12px', color: 'var(--text-1)' }}>{asm.text}</strong>
                                                                                {asm.reason && (
                                                                                    <span style={{ fontSize: '12px', color: 'var(--text-3)' }}>{asm.reason}</span>
                                                                                )}
                                                                            </div>
                                                                        ))}
                                                                        <div style={{ display: 'flex', gap: '6px', marginTop: '4px', flexWrap: 'wrap' }}>
                                                                            <button
                                                                                type="button"
                                                                                className="tn-cr-btn tn-cr-btn--primary"
                                                                                style={{ minHeight: 30, fontSize: '12px' }}
                                                                                onClick={() => {
                                                                                    const names = matchedAssumptions.map(a => a.text).join('; ');
                                                                                    setOpenAssumptionCaseId(null);
                                                                                    setRegenerateInitialInstruction(`Remove assumption (${names}) and keep only confirmed user requirements.`);
                                                                                    setRegeneratingCase(tc);
                                                                                }}
                                                                            >
                                                                                Remove this assumption
                                                                            </button>
                                                                            <button
                                                                                type="button"
                                                                                className="tn-cr-btn"
                                                                                style={{ minHeight: 30, fontSize: '12px' }}
                                                                                onClick={() => setOpenAssumptionCaseId(null)}
                                                                            >
                                                                                Close
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                )}
                                                            </span>
                                                        )}
                                                        {reqKeys.map((rk, rIdx) => {
                                                            const canonicalReqKey = normalizeRequirementKey(String(rk), suiteSlug, rIdx + 1);
                                                            return (
                                                                <button
                                                                    key={canonicalReqKey}
                                                                    type="button"
                                                                    className="tn-cr-req-pill"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        setDrawerReqKey(canonicalReqKey);
                                                                    }}
                                                                >
                                                                    {canonicalReqKey}
                                                                </button>
                                                            );
                                                        })}

                                                        {/* Compact icon actions visible ONLY on focused or expanded case (reserved slot prevents click layout shift); state stays once in ApprovalPill */}
                                                        {canManage && !isEditing && (
                                                            <div
                                                                className={`tn-cr-actions-row ${showCardActions ? 'is-visible' : 'is-hidden'}`}
                                                                aria-hidden={!showCardActions}
                                                                onClick={e => e.stopPropagation()}
                                                            >
                                                                <div className="tn-cr-actions-inline" style={{ gap: 4 }}>
                                                                    <button
                                                                        type="button"
                                                                        className="tn-cr-btn tn-cr-btn--icon"
                                                                        title={isApproved ? 'Reset approval (A)' : 'Approve (A)'}
                                                                        aria-label="Approve"
                                                                        aria-pressed={isApproved}
                                                                        onClick={() => handleApproveCase(tc)}
                                                                    >
                                                                        <Check size={13} />
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        className="tn-cr-btn tn-cr-btn--icon"
                                                                        title="Reject with reason (R)"
                                                                        aria-label="Reject"
                                                                        aria-pressed={isRejected}
                                                                        onClick={() => setRejectTargetCase(tc)}
                                                                    >
                                                                        <X size={13} />
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        className="tn-cr-btn tn-cr-btn--icon"
                                                                        title="Edit (E)"
                                                                        aria-label="Edit"
                                                                        onClick={() => setEditingCaseId(tc.id)}
                                                                    >
                                                                        <Edit3 size={13} />
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        className="tn-cr-btn tn-cr-btn--icon"
                                                                        title="Regenerate (G)"
                                                                        aria-label="Regenerate"
                                                                        onClick={() => {
                                                                            setRegenerateInitialInstruction('');
                                                                            setRegeneratingCase(tc);
                                                                        }}
                                                                    >
                                                                        <RefreshCw size={13} />
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        className="tn-cr-btn tn-cr-btn--icon"
                                                                        title="Open side panel (Enter)"
                                                                        aria-label="Open side panel"
                                                                        onClick={() => setPanelCaseId(tc.id)}
                                                                    >
                                                                        <PanelRightOpen size={13} />
                                                                    </button>
                                                                </div>

                                                                <div className="tn-cr-actions-more-wrap">
                                                                    <button
                                                                        type="button"
                                                                        className="tn-cr-btn tn-cr-btn--icon"
                                                                        title="Approve (A)"
                                                                        aria-label="Approve"
                                                                        onClick={() => handleApproveCase(tc)}
                                                                    >
                                                                        <Check size={13} />
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        className="tn-cr-btn tn-cr-btn--icon"
                                                                        aria-label={`More actions for ${tc.id}`}
                                                                        aria-haspopup="menu"
                                                                        aria-expanded={openMoreCaseId === tc.id}
                                                                        onClick={() => setOpenMoreCaseId(prev => prev === tc.id ? null : tc.id)}
                                                                    >
                                                                        <MoreHorizontal size={15} />
                                                                    </button>

                                                                    {openMoreCaseId === tc.id && (
                                                                        <div className="tn-cr-more-menu" role="menu">
                                                                            <button
                                                                                type="button"
                                                                                className="tn-cr-more-item"
                                                                                role="menuitem"
                                                                                onClick={() => { setOpenMoreCaseId(null); setRejectTargetCase(tc); }}
                                                                            >
                                                                                <X size={13} />
                                                                                <span>Reject case</span>
                                                                            </button>
                                                                            <button
                                                                                type="button"
                                                                                className="tn-cr-more-item"
                                                                                role="menuitem"
                                                                                onClick={() => { setOpenMoreCaseId(null); setEditingCaseId(tc.id); }}
                                                                            >
                                                                                <Edit3 size={13} />
                                                                                <span>Edit case</span>
                                                                            </button>
                                                                            <button
                                                                                type="button"
                                                                                className="tn-cr-more-item"
                                                                                role="menuitem"
                                                                                onClick={() => {
                                                                                    setOpenMoreCaseId(null);
                                                                                    setRegenerateInitialInstruction('');
                                                                                    setRegeneratingCase(tc);
                                                                                }}
                                                                            >
                                                                                <RefreshCw size={13} />
                                                                                <span>Regenerate (diff)</span>
                                                                            </button>
                                                                            <button
                                                                                type="button"
                                                                                className="tn-cr-more-item"
                                                                                role="menuitem"
                                                                                onClick={() => { setOpenMoreCaseId(null); setPanelCaseId(tc.id); }}
                                                                            >
                                                                                <PanelRightOpen size={13} />
                                                                                <span>Open panel</span>
                                                                            </button>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>

                                                    {/* Expanded Inline Body */}
                                                    {isEditing ? (
                                                        <div onClick={e => e.stopPropagation()}>
                                                            <CaseEditorPanel
                                                                testCase={tc}
                                                                suiteRequirements={requirementsList}
                                                                isSaving={isSavingEdit}
                                                                onSave={handleSaveEdit}
                                                                onCancel={() => setEditingCaseId(null)}
                                                            />
                                                        </div>
                                                    ) : isExpanded && (
                                                        <div className="tn-cr-card__body" onClick={e => e.stopPropagation()}>
                                                            <CaseSixElementDetail
                                                                tc={tc}
                                                                suiteSlug={suiteSlug}
                                                                requirementsList={requirementsList}
                                                                onSelectRequirement={(rk) => setDrawerReqKey(rk)}
                                                            />

                                                            {isRejected && tc.rejected_reason && (
                                                                <div className="tn-cr-rejected-reason">
                                                                    <strong>Rejection reason:</strong> {tc.rejected_reason}
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                </article>
                                            );
                                        })}
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Side Detail Panel (Split >= 1280px, Slide-over Drawer <= 1024px) */}
                    {panelCaseId && (() => {
                        const panelCase = localCases.find(c => c.id === panelCaseId);
                        if (!panelCase) return null;
                        const panelStatus = getNormalizedApprovalStatus(panelCase);
                        return (
                            <aside className="tn-cr-side-panel" role="dialog" aria-label={`Details for ${panelCase.id}`}>
                                <div className="tn-cr-side-panel__header">
                                    <div>
                                        <span className="tn-cr-case-id">{panelCase.id}</span>
                                        <h3 className="tn-cr-card__title" style={{ marginTop: 4 }}>{panelCase.title}</h3>
                                    </div>
                                    <button
                                        type="button"
                                        className="tn-cr-btn tn-cr-btn--icon"
                                        aria-label="Close side panel"
                                        onClick={() => setPanelCaseId(null)}
                                    >
                                        <X size={14} />
                                    </button>
                                </div>

                                <div className="tn-cr-card__badges">
                                    <span className="tn-cr-meta-tag">{panelCase.priority} · {panelCase.severity}</span>
                                    <ApprovalPill status={panelStatus} staleReason={panelCase.stale_reason} size="sm" />
                                </div>

                                <CaseSixElementDetail
                                    tc={panelCase}
                                    suiteSlug={suiteSlug}
                                    requirementsList={requirementsList}
                                    onSelectRequirement={(rk) => setDrawerReqKey(rk)}
                                />

                                {canManage && (
                                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', paddingTop: 8, borderTop: '1px solid var(--line)' }}>
                                        <button type="button" className="tn-cr-btn tn-cr-btn--primary" onClick={() => handleApproveCase(panelCase)}>
                                            <Check size={13} />
                                            <span>Approve</span>
                                        </button>
                                        <button type="button" className="tn-cr-btn" onClick={() => setRejectTargetCase(panelCase)}>
                                            <X size={13} />
                                            <span>Reject</span>
                                        </button>
                                        <button type="button" className="tn-cr-btn" onClick={() => setEditingCaseId(panelCase.id)}>
                                            <Edit3 size={13} />
                                            <span>Edit</span>
                                        </button>
                                        <button
                                            type="button"
                                            className="tn-cr-btn"
                                            onClick={() => {
                                                setRegenerateInitialInstruction('');
                                                setRegeneratingCase(panelCase);
                                            }}
                                        >
                                            <RefreshCw size={13} />
                                            <span>Regenerate</span>
                                        </button>
                                    </div>
                                )}
                            </aside>
                        );
                    })()}
                </div>
            )}

            {footerSlot && (
                <div className="tn-cr-footer">
                    {footerSlot}
                </div>
            )}

            {/* Sticky Phone Bottom Review Bar (<= 430px) */}
            {canManage && activeCaseForMobile && (
                <div className="tn-cr-mobile-bar" role="region" aria-label="Quick review bar">
                    <button
                        type="button"
                        className="tn-cr-btn tn-cr-btn--primary"
                        onClick={() => handleApproveCase(activeCaseForMobile)}
                    >
                        <Check size={14} />
                        <span>{getNormalizedApprovalStatus(activeCaseForMobile) === 'approved' ? 'Approved' : 'Approve'}</span>
                    </button>
                    <button
                        type="button"
                        className="tn-cr-btn"
                        onClick={() => setRejectTargetCase(activeCaseForMobile)}
                    >
                        <X size={14} />
                        <span>Reject</span>
                    </button>
                    <button
                        type="button"
                        className="tn-cr-btn"
                        onClick={handleNextCase}
                    >
                        <ArrowDown size={14} />
                        <span>Next</span>
                    </button>
                </div>
            )}

            {/* Dialogs & Drawers */}
            <RejectReasonDialog
                isOpen={Boolean(rejectTargetCase)}
                testCase={rejectTargetCase}
                onClose={() => setRejectTargetCase(null)}
                onConfirm={handleConfirmReject}
            />

            <ApproveRemainingDialog
                isOpen={approveBulkOpen}
                onClose={() => setApproveBulkOpen(false)}
                onConfirm={handleConfirmBulkApprove}
                pendingCases={pendingCases}
                rejectedCount={counts.rejected}
                totalCount={counts.total}
            />

            {regeneratingCase && (
                <CaseRegeneratePanel
                    testCase={regeneratingCase}
                    initialInstruction={regenerateInitialInstruction}
                    onApplySuccess={(applied) => {
                        setRegenerateInitialInstruction('');
                        handleApplyRegenerate(applied);
                    }}
                    onClose={() => {
                        setRegenerateInitialInstruction('');
                        setRegeneratingCase(null);
                    }}
                />
            )}

            <RequirementDrawer
                isOpen={Boolean(drawerReqKey)}
                onClose={() => setDrawerReqKey(null)}
                requirementKey={drawerReqKey}
                suiteId={suiteId}
                suiteCases={localCases}
                onRequirementUpdated={() => onRefresh?.()}
                onRequirementDeleted={() => onRefresh?.()}
                onSelectTestCase={(tcId) => {
                    setDrawerReqKey(null);
                    focusCaseCard(tcId);
                }}
            />
        </section>
    );
};

export default CaseReview;
