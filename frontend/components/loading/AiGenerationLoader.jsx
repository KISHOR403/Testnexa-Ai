import React, { useEffect, useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import TestSignalIndicator from './TestSignalIndicator';

/**
 * Real SSE-backed generation workflow stages.
 */
const DEFAULT_STAGES = [
    { id: 'analyzing', label: 'Analyzing requirements & criteria', tag: '01' },
    { id: 'scenarios', label: 'Generating test scenarios', tag: '02' },
    { id: 'edge_cases', label: 'Evaluating edge & boundary cases', tag: '03' },
    { id: 'mapping', label: 'Mapping requirement coverage', tag: '04' },
    { id: 'repair', label: 'Running coverage & depth guard', tag: '05' },
    { id: 'saving', label: 'Saving suite in single transaction', tag: '06' }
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
    const [elapsedSeconds, setElapsedSeconds] = useState(0);

    useEffect(() => {
        if (error) return;
        const interval = setInterval(() => {
            setElapsedSeconds(prev => prev + 1);
        }, 1000);
        return () => clearInterval(interval);
    }, [error]);

    const displayTitle = title || (requirement ? requirement.slice(0, 48) + (requirement.length > 48 ? '...' : '') : 'Software Requirement');
    const targetType = (settings.type || 'Web').toUpperCase();
    const depthLevel = settings.level || 'Standard';
    const charCount = requirement ? requirement.trim().length : 0;

    const activeIdx = activeStage ? DEFAULT_STAGES.findIndex(s => s.id === activeStage) : -1;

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
                        <h3 className="tn-ai-gen-error-title">Test Suite Generation Interrupted</h3>
                        <p className="tn-ai-gen-error-msg">{error}</p>
                    </div>
                </div>

                <div className="tn-ai-gen-error-actions">
                    {onRetry && (
                        <button type="button" onClick={onRetry} className="tn-ai-gen-btn-retry">
                            <RefreshCw size={14} />
                            <span>Retry Generation</span>
                        </button>
                    )}
                    {onCancel && (
                        <button type="button" onClick={onCancel} className="tn-ai-gen-btn-dismiss">
                            Dismiss
                        </button>
                    )}
                </div>
            </div>
        );
    }

    return (
        <div
            className={`tn-ai-gen-loader ${className}`.trim()}
            role="status"
            aria-live="polite"
            aria-busy="true"
        >
            <div className="tn-ai-gen-header">
                <TestSignalIndicator
                    size="md"
                    showWaveform={true}
                    ariaLabel="AI test synthesis engine active"
                />

                <div className="tn-ai-gen-header__content">
                    <div className="tn-ai-gen-badge-row">
                        <span className="tn-ai-gen-pill tn-ai-gen-pill--active">
                            <span className="tn-ai-gen-pill__pulse" />
                            <span>LIVE SSE STREAM</span>
                        </span>
                        <span className="tn-ai-gen-pill">
                            <span>SINGLE TRANSACTION</span>
                        </span>
                    </div>

                    <h3 className="tn-ai-gen-title">Synthesizing QA Test Suite</h3>

                    <p className="tn-ai-gen-description">
                        Processing specification for <strong>{displayTitle}</strong>. Real-time stage telemetry updates as each phase completes.
                    </p>
                </div>
            </div>

            <div className="tn-ai-gen-specs">
                <div className="tn-ai-gen-spec-item">
                    <span className="tn-ai-gen-spec-label">Target:</span>
                    <span className="tn-ai-gen-spec-val">{targetType}</span>
                </div>
                <span className="tn-ai-gen-spec-divider">•</span>
                <div className="tn-ai-gen-spec-item">
                    <span className="tn-ai-gen-spec-label">Depth:</span>
                    <span className="tn-ai-gen-spec-val">{depthLevel}</span>
                </div>
                <span className="tn-ai-gen-spec-divider">•</span>
                <div className="tn-ai-gen-spec-item">
                    <span className="tn-ai-gen-spec-label">Specification:</span>
                    <span className="tn-ai-gen-spec-val">{charCount} chars</span>
                </div>
                <span className="tn-ai-gen-spec-divider">•</span>
                <div className="tn-ai-gen-spec-item">
                    <span className="tn-ai-gen-spec-label">Elapsed:</span>
                    <span className="tn-ai-gen-spec-val">{elapsedSeconds}s</span>
                </div>
            </div>

            <div className="tn-ai-gen-sweep" aria-hidden="true">
                <div className="tn-ai-gen-sweep-bar" />
            </div>

            <div className="tn-ai-gen-stages">
                <div className="tn-ai-gen-stages-title-row">
                    <span>Verification Sequence</span>
                    <span>{confirmedStages.length}/{DEFAULT_STAGES.length} Complete</span>
                </div>

                {DEFAULT_STAGES.map((stage, idx) => {
                    const isCompleted = confirmedStages.includes(stage.id);
                    const isActive = !isCompleted && (activeStage === stage.id || (activeIdx === -1 && idx === 0));
                    const detail = stageDetails[stage.id];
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
                            className={`tn-ai-gen-stage-item ${isCompleted ? 'is-completed' : isActive ? 'is-active' : ''}`}
                        >
                            <span className="tn-ai-gen-stage-indicator">{stage.tag}</span>
                            <span className="tn-ai-gen-stage-name">
                                {stage.label}
                                {countLabel ? ` (${countLabel})` : ''}
                            </span>
                            <span className="tn-ai-gen-stage-status">
                                {isCompleted ? 'Done' : isActive ? 'In Progress' : 'Pending'}
                            </span>
                        </div>
                    );
                })}
            </div>

            <div className="tn-ai-gen-footer">
                <div className="tn-ai-gen-footer-meta">
                    <span>Gemini QA Reasoning Core</span>
                    <span>•</span>
                    <span>90s timeout &amp; abort enabled</span>
                </div>

                {onCancel && (
                    <button type="button" onClick={onCancel} className="tn-ai-gen-btn-cancel">
                        Cancel Request
                    </button>
                )}
            </div>
        </div>
    );
};

export default AiGenerationLoader;
