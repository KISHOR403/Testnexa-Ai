import React, { useEffect, useState } from 'react';
import { AlertTriangle, RefreshCw, Check, Circle, Loader2 } from 'lucide-react';
import TestSignalIndicator from './TestSignalIndicator';

/**
 * Real SSE-backed generation workflow stages.
 */
const DEFAULT_STAGES = [
    { id: 'analyzing', label: 'Analyzing requirements and criteria' },
    { id: 'scenarios', label: 'Generating test scenarios' },
    { id: 'edge_cases', label: 'Evaluating edge and boundary cases' },
    { id: 'mapping', label: 'Mapping requirement coverage' },
    { id: 'repair', label: 'Running coverage and depth guard' },
    { id: 'saving', label: 'Saving suite in single transaction' }
];

export const AiGenerationLoader = ({
    requirement = '',
    title = '',
    settings = {},
    activeStage = null,
    confirmedStages = [],
    stageDetails = {},
    error = null,
    onRetry = null,
    onCancel = null,
    className = ''
}) => {
    const [mountMs] = useState(() => Date.now());
    const [nowMs, setNowMs] = useState(mountMs);
    const [stageTimes, setStageTimes] = useState({}); // stageId -> { startedAt, completedAt }

    useEffect(() => {
        if (error) return;
        const interval = setInterval(() => {
            setNowMs(Date.now());
        }, 250);
        return () => clearInterval(interval);
    }, [error]);

    useEffect(() => {
        const now = Date.now();
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setStageTimes(prev => {
            let changed = false;
            const next = { ...prev };
            if (activeStage && !next[activeStage]?.startedAt) {
                next[activeStage] = {
                    ...next[activeStage],
                    startedAt: stageDetails[activeStage]?.timestamp
                        ? Date.parse(stageDetails[activeStage].timestamp) || now
                        : now
                };
                changed = true;
            }
            for (const cid of confirmedStages) {
                const entry = next[cid] || { startedAt: now };
                if (!entry.completedAt) {
                    next[cid] = { ...entry, completedAt: now };
                    changed = true;
                }
            }
            return changed ? next : prev;
        });
    }, [activeStage, confirmedStages, stageDetails]);

    const elapsedSeconds = Math.max(0, Math.floor((nowMs - mountMs) / 1000));
    const displayTitle = title || (requirement ? requirement.slice(0, 48) + (requirement.length > 48 ? '...' : '') : 'Software Requirement');
    const targetType = (settings.type || 'Web').toUpperCase();
    const depthLevel = settings.level || 'Standard';
    const charCount = requirement ? requirement.trim().length : 0;

    const activeIdx = activeStage ? DEFAULT_STAGES.findIndex(s => s.id === activeStage) : -1;
    const currentStageObj = activeIdx >= 0 ? DEFAULT_STAGES[activeIdx] : DEFAULT_STAGES[0];

    if (error) {
        return (
            <div
                className={`tn-ai-gen-error-card ${className}`.trim()}
                role="alert"
                aria-live="assertive"
            >
                <div className="tn-ai-gen-error-header">
                    <AlertTriangle className="tn-ai-gen-error-icon" />
                    <div className="tn-ai-gen-error-content">
                        <h3 className="tn-ai-gen-error-title">Test suite generation failed</h3>
                        <p className="tn-ai-gen-error-msg">{error}</p>
                    </div>
                </div>

                <div className="tn-ai-gen-error-actions">
                    {onRetry && (
                        <button type="button" onClick={onRetry} className="tn-ai-gen-btn-retry">
                            <RefreshCw size={14} />
                            <span>Retry</span>
                        </button>
                    )}
                    {onCancel && (
                        <button type="button" onClick={onCancel} className="tn-ai-gen-btn-dismiss">
                            Back to specification
                        </button>
                    )}
                </div>
            </div>
        );
    }

    return (
        <div
            className={`tn-ai-gen-loader ${className}`.trim()}
            aria-busy="true"
        >
            <div className="tn-ai-gen-header">
                <TestSignalIndicator
                    size="md"
                    showWaveform={true}
                    ariaLabel="AI test suite generator running"
                />

                <div className="tn-ai-gen-header__content">
                    <div className="tn-ai-gen-badge-row">
                        <span className="tn-ai-gen-pill tn-ai-gen-pill--active">
                            <span className="tn-ai-gen-pill__pulse" />
                            <span>Live SSE stream</span>
                        </span>
                        <span className="tn-ai-gen-pill">
                            <span>Single transaction</span>
                        </span>
                    </div>

                    <h3 className="tn-ai-gen-title">Synthesizing QA test suite</h3>

                    <p className="tn-ai-gen-description">
                        Processing specification for <strong>{displayTitle}</strong>. Updates stream live as each phase completes.
                    </p>
                </div>
            </div>

            <div className="tn-ai-gen-specs" style={{ fontVariantNumeric: 'tabular-nums' }}>
                <div className="tn-ai-gen-spec-item">
                    <span className="tn-ai-gen-spec-label">Target:</span>
                    <span className="tn-ai-gen-spec-val">{targetType}</span>
                </div>
                <span className="tn-ai-gen-spec-divider">·</span>
                <div className="tn-ai-gen-spec-item">
                    <span className="tn-ai-gen-spec-label">Depth:</span>
                    <span className="tn-ai-gen-spec-val">{depthLevel}</span>
                </div>
                <span className="tn-ai-gen-spec-divider">·</span>
                <div className="tn-ai-gen-spec-item">
                    <span className="tn-ai-gen-spec-label">Input:</span>
                    <span className="tn-ai-gen-spec-val">{charCount} chars</span>
                </div>
                <span className="tn-ai-gen-spec-divider">·</span>
                <div className="tn-ai-gen-spec-item">
                    <span className="tn-ai-gen-spec-label">Elapsed:</span>
                    <span className="tn-ai-gen-spec-val">{elapsedSeconds}s</span>
                </div>
            </div>

            <div className="tn-ai-gen-sweep" aria-hidden="true">
                <div className="tn-ai-gen-sweep-bar" />
            </div>

            {/* Vertical stage list with polite aria-live announcements */}
            <div className="tn-ai-gen-stages" role="status" aria-live="polite">
                <div className="tn-ai-gen-stages-title-row">
                    <span>Generation progress — {currentStageObj?.label}</span>
                    <span style={{ fontVariantNumeric: 'tabular-nums' }}>{confirmedStages.length}/{DEFAULT_STAGES.length} complete</span>
                </div>

                {DEFAULT_STAGES.map((stage, idx) => {
                    const isCompleted = confirmedStages.includes(stage.id);
                    const isActive = !isCompleted && (activeStage === stage.id || (activeIdx === -1 && idx === 0));
                    const detail = stageDetails[stage.id];
                    const timing = stageTimes[stage.id];
                    const stageDurationSec = timing?.startedAt
                        ? (((timing.completedAt || nowMs) - timing.startedAt) / 1000).toFixed(1)
                        : null;

                    const countLabel = detail?.counts
                        ? Object.entries(detail.counts)
                            .filter(([, v]) => v !== undefined && v !== null)
                            .slice(0, 2)
                            .map(([k, v]) => `${k}: ${v}`)
                            .join(', ')
                        : '';

                    return (
                        <div
                            key={stage.id}
                            data-stage-id={stage.id}
                            data-stage-state={isCompleted ? 'done' : isActive ? 'running' : 'pending'}
                            className={`tn-ai-gen-stage-item ${isCompleted ? 'is-completed' : isActive ? 'is-active' : ''}`}
                        >
                            <span className="tn-ai-gen-stage-indicator" aria-hidden="true">
                                {isCompleted ? (
                                    <Check size={12} strokeWidth={2.5} />
                                ) : isActive ? (
                                    <Loader2 size={12} className="tn-ai-gen-spinner" />
                                ) : (
                                    <Circle size={11} strokeWidth={1.75} />
                                )}
                            </span>
                            <span className="tn-ai-gen-stage-name">
                                {stage.label}
                                {countLabel ? ` (${countLabel})` : ''}
                            </span>
                            <span className="tn-ai-gen-stage-status" style={{ fontVariantNumeric: 'tabular-nums' }}>
                                {isCompleted
                                    ? `Done${stageDurationSec ? ` · ${stageDurationSec}s` : ''}`
                                    : isActive
                                        ? `Running${stageDurationSec ? ` · ${stageDurationSec}s` : ''}`
                                        : 'Pending'}
                            </span>
                        </div>
                    );
                })}
            </div>

            <div className="tn-ai-gen-footer">
                <div className="tn-ai-gen-footer-meta">
                    <span>Gemini QA Engine</span>
                    <span>·</span>
                    <span>90s timeout &amp; abort supported</span>
                </div>

                {onCancel && (
                    <button type="button" onClick={onCancel} className="tn-ai-gen-btn-cancel">
                        Cancel
                    </button>
                )}
            </div>
        </div>
    );
};

export default AiGenerationLoader;
