import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { X, Plus, Trash2, ArrowUp, ArrowDown, Check, Layers, Code, Shield } from 'lucide-react';

const CATEGORIES = ['Functional', 'Negative', 'Edge Case', 'Non-Functional', 'Security', 'API'];
const PRIORITIES = ['High', 'Medium-High', 'Medium', 'Low'];

const getSuiteData = (session) => {
    const suite = session?.suiteData || session?.suite_data || session?.data || session?.suite || null;
    return suite?.suiteData || suite?.suite_data || suite?.data || suite;
};

const getRequirementId = (req) => req && typeof req === 'object'
    ? req.key || req.id || req.reqId || req.requirementId || ''
    : '';

const getRequirementTitle = (req) => typeof req === 'string'
    ? req
    : req?.title || req?.description || req?.requirement || req?.text || '';

const extractRequirementsFromSuite = (suite) => {
    const source = [suite?.requirements, suite?.understanding?.functional_requirements, suite?.traceability?.matrix]
        .find(val => Array.isArray(val) ? val.length : val && typeof val === 'object' && Object.keys(val).length) || [];
    const entries = Array.isArray(source) ? source : Object.entries(source).map(([id, val]) =>
        typeof val === 'object' && val !== null ? { ...val, id: val.id || val.reqId || id } : { id, description: String(val || '') }
    );
    return entries
        .map(req => ({ id: String(getRequirementId(req) || ''), title: getRequirementTitle(req) }))
        .filter(req => req.id);
};

const DEFAULT_PLAYWRIGHT_TEMPLATE = `async (page, expect) => {
  // 1. Navigate to target view
  await page.goto('/');
  // 2. Perform step actions
  await expect(page.locator('body')).toBeVisible();
  // 3. Validate expected result
  const title = await page.title();
  expect(title).toBeTruthy();
}`;

const TestCaseEditorModal = ({
    isOpen = true,
    onClose,
    mode = 'create',
    testCase = null,
    initialCase = null,
    suites = [],
    selectedSuiteId = '',
    activeSuiteId = '',
    onSave,
    isSaving = false
}) => {
    const targetCase = initialCase || testCase;
    const isEdit = mode === 'edit' && Boolean(targetCase);
    const targetSuiteId = selectedSuiteId || activeSuiteId || targetCase?.suiteId || suites[0]?.id || '';

    const [suiteId, setSuiteId] = useState(targetCase?.suiteId || targetSuiteId);
    const [testCaseIdInput, setTestCaseIdInput] = useState('');
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [preconditions, setPreconditions] = useState([]);
    const [type, setType] = useState('Functional');
    const [priority, setPriority] = useState('Medium');
    const [method, setMethod] = useState('manual');
    const [status, setStatus] = useState('Draft');
    const [requirementIds, setRequirementIds] = useState([]);
    const [selectedAddReq, setSelectedAddReq] = useState('');
    const [expectedResult, setExpectedResult] = useState('');
    const [steps, setSteps] = useState([{ action: '', expected: '', testData: '' }]);
    const [testDataStructured, setTestDataStructured] = useState([]);
    const [tags, setTags] = useState([]);
    const [newTag, setNewTag] = useState('');
    const [tagWarning, setTagWarning] = useState('');
    const [framework, setFramework] = useState('playwright');
    const [scriptRef, setScriptRef] = useState('');
    const [scriptCode, setScriptCode] = useState('');
    const [formError, setFormError] = useState('');
    const [baselineSnapshot, setBaselineSnapshot] = useState('');

    // Selected suite session object
    const activeSuite = useMemo(() => {
        return suites.find(s => String(s.id) === String(suiteId)) || suites[0] || null;
    }, [suites, suiteId]);

    // Available requirements from chosen suite
    const availableRequirements = useMemo(() => {
        if (!activeSuite?.session) return [];
        return extractRequirementsFromSuite(getSuiteData(activeSuite.session));
    }, [activeSuite]);

    // Initialize or reset form state
    useEffect(() => {
        if (!isOpen) return;
        setFormError('');
        setTagWarning('');
        setSelectedAddReq('');
        setNewTag('');
        if (isEdit && targetCase) {
            const initSuiteId = targetCase.suiteId || targetSuiteId;
            const initTitle = targetCase.title || '';
            const initDesc = targetCase.description || '';
            const initPre = Array.isArray(targetCase.preconditions)
                ? targetCase.preconditions.map(String)
                : (targetCase.preconditions ? String(targetCase.preconditions).split('\n').filter(Boolean) : []);
            const initType = targetCase.type || 'Functional';
            const initPriority = targetCase.priority || 'Medium';
            const initMethod = targetCase.testingMethod || targetCase.method || 'manual';
            const initStatus = targetCase.lifecycle === 'ready' ? 'Ready' : targetCase.lifecycle === 'draft' ? 'Draft' : 'Needs Review';
            const initReqs = Array.isArray(targetCase.raw?.requirement_ids) && targetCase.raw.requirement_ids.length > 0
                ? targetCase.raw.requirement_ids.filter(r => r && r !== 'Unlinked').map(String)
                : (targetCase.requirementId && targetCase.requirementId !== 'Unlinked' ? [String(targetCase.requirementId)] : []);
            const initExpected = targetCase.expectedResult || targetCase.expected || '';
            const initSteps = Array.isArray(targetCase.steps) && targetCase.steps.length > 0
                ? targetCase.steps.map(s => ({
                    action: typeof s === 'object' ? s.action || s.description || s.step || '' : String(s),
                    expected: typeof s === 'object' ? s.expectedResult || s.expected || '' : '',
                    testData: typeof s === 'object' ? s.testDataReference || s.testData || s.data || '' : ''
                }))
                : [{ action: '', expected: '', testData: '' }];
            const rawData = Array.isArray(targetCase.testDataStructured) && targetCase.testDataStructured.length > 0
                ? targetCase.testDataStructured
                : (Array.isArray(targetCase.raw?.testDataStructured) ? targetCase.raw.testDataStructured : []);
            const initData = rawData.map(d => ({
                name: String(d.name || ''),
                value: String(d.value ?? ''),
                dataType: String(d.dataType || 'string'),
                classification: String(d.classification || 'valid')
            }));
            const initTags = Array.isArray(targetCase.raw?.tags)
                ? targetCase.raw.tags.map(String)
                : (Array.isArray(targetCase.tags) ? targetCase.tags.map(String) : []);

            const mapping = targetCase.automationMapping || {};
            const initFw = mapping.framework || 'playwright';
            const initScriptRef = mapping.scriptRef || mapping.automationTestId || '';
            const initScriptCode = mapping.scriptCode || mapping.code || '';

            setSuiteId(initSuiteId);
            setTestCaseIdInput(targetCase.id || '');
            setTitle(initTitle);
            setDescription(initDesc);
            setPreconditions(initPre);
            setType(initType);
            setPriority(initPriority);
            setMethod(initMethod);
            setStatus(initStatus);
            setRequirementIds(initReqs);
            setExpectedResult(initExpected);
            setSteps(initSteps);
            setTestDataStructured(initData);
            setTags(initTags);
            setFramework(initFw);
            setScriptRef(initScriptRef);
            setScriptCode(initScriptCode);
            setBaselineSnapshot(JSON.stringify({
                initSuiteId, initTitle, initDesc, initPre, initType, initPriority, initMethod, initStatus,
                initReqs, initExpected, initSteps, initData, initTags, initFw, initScriptRef, initScriptCode
            }));
        } else {
            const initSteps = [{ action: '', expected: '', testData: '' }];
            setSuiteId(targetSuiteId);
            setTestCaseIdInput('');
            setTitle('');
            setDescription('');
            setPreconditions([]);
            setType('Functional');
            setPriority('Medium');
            setMethod('manual');
            setStatus('Draft');
            setRequirementIds([]);
            setExpectedResult('');
            setSteps(initSteps);
            setTestDataStructured([]);
            setTags([]);
            setFramework('playwright');
            setScriptRef('');
            setScriptCode(DEFAULT_PLAYWRIGHT_TEMPLATE);
            setBaselineSnapshot(JSON.stringify({
                initSuiteId: targetSuiteId, initTitle: '', initDesc: '', initPre: [], initType: 'Functional',
                initPriority: 'Medium', initMethod: 'manual', initStatus: 'Draft', initReqs: [], initExpected: '',
                initSteps, initData: [], initTags: [], initFw: 'playwright', initScriptRef: '', initScriptCode: DEFAULT_PLAYWRIGHT_TEMPLATE
            }));
        }
    }, [isOpen, isEdit, targetCase, targetSuiteId, suites]);

    const isDirty = useMemo(() => {
        const current = JSON.stringify({
            initSuiteId: suiteId, initTitle: title, initDesc: description, initPre: preconditions,
            initType: type, initPriority: priority, initMethod: method, initStatus: status,
            initReqs: requirementIds, initExpected: expectedResult, initSteps: steps,
            initData: testDataStructured, initTags: tags, initFw: framework,
            initScriptRef: scriptRef, initScriptCode: scriptCode
        });
        return current !== baselineSnapshot;
    }, [suiteId, title, description, preconditions, type, priority, method, status, requirementIds, expectedResult, steps, testDataStructured, tags, framework, scriptRef, scriptCode, baselineSnapshot]);

    const handleSafeClose = () => {
        if (isDirty && !window.confirm('You have unsaved changes. Discard them?')) {
            return;
        }
        onClose();
    };

    if (!isOpen) return null;

    // Preconditions handlers
    const handleAddPrecondition = () => {
        if (preconditions.length >= 15) return;
        setPreconditions(prev => [...prev, '']);
    };

    const handleUpdatePrecondition = (idx, val) => {
        setPreconditions(prev => prev.map((p, i) => i === idx ? val.slice(0, 300) : p));
    };

    const handleMovePrecondition = (idx, direction) => {
        const target = direction === 'up' ? idx - 1 : idx + 1;
        if (target < 0 || target >= preconditions.length) return;
        setPreconditions(prev => {
            const copy = [...prev];
            const [item] = copy.splice(idx, 1);
            copy.splice(target, 0, item);
            return copy;
        });
    };

    const handleRemovePrecondition = (idx) => {
        const cur = String(preconditions[idx] || '').trim();
        if (cur && !window.confirm(`Remove precondition "${cur.slice(0, 60)}"?`)) return;
        setPreconditions(prev => prev.filter((_, i) => i !== idx));
    };

    // Step handlers
    const handleAddStep = () => {
        setSteps(prev => [...prev, { action: '', expected: '', testData: '' }]);
    };

    const handleRemoveStep = (index) => {
        setSteps(prev => {
            if (prev.length <= 1) return [{ action: '', expected: '', testData: '' }];
            return prev.filter((_, idx) => idx !== index);
        });
    };

    const handleStepChange = (index, field, value) => {
        setSteps(prev => prev.map((step, idx) => idx === index ? { ...step, [field]: value } : step));
    };

    const handleMoveStep = (index, direction) => {
        setSteps(prev => {
            const target = direction === 'up' ? index - 1 : index + 1;
            if (target < 0 || target >= prev.length) return prev;
            const updated = [...prev];
            const temp = updated[index];
            updated[index] = updated[target];
            updated[target] = temp;
            return updated;
        });
    };

    // Structured test data handlers
    const handleAddDataRow = () => {
        if (testDataStructured.length >= 30) return;
        setTestDataStructured(prev => [...prev, { name: '', value: '', dataType: 'string', classification: 'valid' }]);
    };

    const handleDataRowChange = (idx, field, val) => {
        setTestDataStructured(prev => prev.map((row, i) => i === idx ? { ...row, [field]: val } : row));
    };

    const handleRemoveDataRow = (idx) => {
        setTestDataStructured(prev => prev.filter((_, i) => i !== idx));
    };

    // Requirements handlers
    const handleLinkRequirement = (reqId) => {
        if (!reqId || requirementIds.includes(reqId)) return;
        setRequirementIds(prev => [...prev, reqId]);
        setSelectedAddReq('');
    };

    const handleUnlinkRequirement = (reqId) => {
        setRequirementIds(prev => prev.filter(id => id !== reqId));
    };

    // Tags handlers
    const handleAddTag = (raw) => {
        const clean = String(raw || '').trim().replace(/^#/, '').slice(0, 30);
        setTagWarning('');
        if (!clean) return;
        if (tags.some(t => t.toLowerCase() === clean.toLowerCase())) {
            setTagWarning(`Tag "#${clean}" is already added.`);
            return;
        }
        if (tags.length >= 10) {
            setTagWarning('Maximum 10 tags allowed.');
            return;
        }
        setTags(prev => [...prev, clean]);
        setNewTag('');
    };

    const handleRemoveTag = (tagToRemove) => {
        setTags(prev => prev.filter(t => t !== tagToRemove));
    };

    // Form submit validation & dispatcher
    const handleSubmit = async (desiredStatus = status) => {
        if (isSaving) return;
        setFormError('');
        const trimmedTitle = title.trim();
        if (!trimmedTitle || trimmedTitle.length < 5) {
            setFormError('Title must be at least 5 characters.');
            return;
        }

        if (!suiteId) {
            setFormError('Please select a target test suite.');
            return;
        }

        const incompleteDataIdx = testDataStructured.findIndex(d => {
            const hasName = String(d.name || '').trim().length > 0;
            const hasVal = String(d.value ?? '').trim().length > 0;
            return hasName !== hasVal;
        });
        if (incompleteDataIdx !== -1) {
            setFormError(`Test Data row ${incompleteDataIdx + 1} requires both a Name and a Value.`);
            return;
        }

        const cleanSteps = steps
            .map((s, idx) => ({
                stepNumber: idx + 1,
                action: s.action.trim(),
                expected: s.expected.trim(),
                expectedResult: s.expected.trim(),
                data: s.testData ? s.testData.trim() : '',
                testDataReference: s.testData ? s.testData.trim() : '',
                ...(s.testData && s.testData.trim() ? { testData: s.testData.trim() } : {})
            }))
            .filter(s => s.action || s.expected);

        if (cleanSteps.length === 0 || cleanSteps.some(s => !s.action || !s.expected)) {
            setFormError('Every step must include both an Action and an Expected Result.');
            return;
        }

        if (!expectedResult.trim()) {
            setFormError('Please provide an Overall Expected Result.');
            return;
        }

        if (desiredStatus === 'Ready' && method === 'automated' && !scriptRef.trim() && !scriptCode.trim()) {
            setFormError('Automated test cases require a Playwright script reference or executable script before being marked Ready.');
            return;
        }

        const preList = preconditions.map(line => line.trim()).filter(Boolean);
        const cleanDataRows = testDataStructured
            .filter(d => String(d.name || '').trim() || String(d.value ?? '').trim())
            .map(d => ({
                name: String(d.name || 'Input').trim(),
                value: String(d.value ?? ''),
                dataType: String(d.dataType || 'string').trim(),
                classification: String(d.classification || 'valid').trim()
            }));

        const isAutomated = method === 'automated';
        const existingMapping = initialCase?.automationMapping || {};
        const mappingChanged = scriptCode !== (existingMapping.scriptCode || existingMapping.code || '')
            || scriptRef.trim() !== (existingMapping.scriptRef || '');

        const automationMapping = isAutomated ? {
            ...existingMapping,
            framework: framework || 'playwright',
            scriptRef: scriptRef.trim(),
            scriptCode: scriptCode,
            mappingStatus: mappingChanged ? 'configured' : existingMapping.mappingStatus || 'configured',
            validationStatus: scriptCode.trim() ? 'valid' : existingMapping.validationStatus || 'unvalidated',
            updatedAt: new Date().toISOString()
        } : null;

        const nextCase = {
            ...(initialCase?.raw || {}),
            id: isEdit ? initialCase.id : (testCaseIdInput.trim() || ''),
            title: trimmedTitle,
            description: description.trim(),
            preconditions: preList,
            steps: cleanSteps,
            testDataStructured: cleanDataRows,
            expectedResult: expectedResult.trim(),
            overallExpectedResult: expectedResult.trim(),
            priority,
            type,
            executionType: method,
            testingMethod: method,
            status: desiredStatus,
            requirementId: requirementIds[0] || '',
            requirement_ids: requirementIds,
            tags,
            automationMapping,
            updatedAt: new Date().toISOString(),
            ...(initialCase ? {} : { createdAt: new Date().toISOString() })
        };

        try {
            await onSave(suiteId, targetCase, nextCase, desiredStatus);
            onClose();
        } catch (err) {
            setFormError(err.message || 'Failed to save test case. Please verify the input and try again.');
        }
    };

    const reviewStatusDisplay = targetCase?.raw?.approval_status
        ? String(targetCase.raw.approval_status).replace(/^\w/, c => c.toUpperCase())
        : status;

    return createPortal(
        <div className="tc-modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) handleSafeClose(); }}>
            <section className="tc-form-dialog" role="dialog" aria-modal="true" aria-labelledby="tc-form-title">
                <header>
                    <div className="tc-form-header-main">
                        <div className="tc-form-header-badges">
                            <span className="tc-form-pill tc-form-pill--id">
                                {isEdit ? initialCase.id : (testCaseIdInput.trim() || 'NEW CASE')}
                            </span>
                            <span className="tc-form-pill">{isEdit ? 'Editing' : 'Create Test Case'}</span>
                            <span className="tc-form-pill">{type}</span>
                            <span className="tc-form-pill">{priority}</span>
                            <span className="tc-form-pill">{method === 'api' ? 'API' : method === 'automated' ? 'Automated' : 'Manual'}</span>
                            <span className="tc-form-pill">{reviewStatusDisplay}</span>
                        </div>
                        <h2 id="tc-form-title">{isEdit ? `Edit Test Case: ${initialCase.id}` : 'Create New Test Case'}</h2>
                    </div>
                    <button type="button" className="tc-form-close-btn" aria-label="Close form" onClick={handleSafeClose} disabled={isSaving}>
                        <X size={16} />
                    </button>
                </header>

                <form onSubmit={e => { e.preventDefault(); handleSubmit(status); }}>
                    {/* Basic Info */}
                    <div className="tc-form-section">
                        {!isEdit && (
                            <label>
                                Test Case ID (Optional — auto-generated if empty)
                                <input
                                    value={testCaseIdInput}
                                    onChange={e => setTestCaseIdInput(e.target.value.replace(/[^A-Za-z0-9_-]/g, ''))}
                                    placeholder="e.g. TC_LOGIN_004"
                                    maxLength={64}
                                />
                            </label>
                        )}

                        <label>
                            <div className="tc-form-label-row">
                                <span>Title *</span>
                                <span className="tc-char-count">{title.length}/140</span>
                            </div>
                            <input
                                value={title}
                                onChange={e => setTitle(e.target.value)}
                                placeholder="e.g. Verify login fails when an incorrect password is entered"
                                maxLength={140}
                                required
                            />
                        </label>

                        <label>
                            <div className="tc-form-label-row">
                                <span>Overview &amp; Description</span>
                                <span className="tc-char-count">{description.length}/2000</span>
                            </div>
                            <textarea
                                value={description}
                                onChange={e => setDescription(e.target.value)}
                                rows={3}
                                maxLength={2000}
                                placeholder="Detail test scope, intent, and scenario boundaries..."
                            />
                            <span className="tc-helper-text">Describe test objective and boundary context without altering step sequence.</span>
                        </label>
                    </div>

                    {/* Suite + Classification Controls */}
                    <div className="tc-form-section">
                        <label>
                            Target Suite *
                            <select
                                value={suiteId}
                                onChange={e => { setSuiteId(e.target.value); setRequirementIds([]); }}
                                disabled={isEdit}
                            >
                                {suites.map(s => (
                                    <option key={s.id} value={s.id}>
                                        {s.name} ({s.context ? s.context.toUpperCase() + ' · ' : ''}{s.caseCount ?? 0} cases)
                                    </option>
                                ))}
                            </select>
                        </label>

                        <div className="tc-form-grid-4">
                            <label>
                                Category
                                <select value={type} onChange={e => setType(e.target.value)}>
                                    {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                                </select>
                            </label>

                            <label>
                                Testing Method
                                <select value={method} onChange={e => setMethod(e.target.value)}>
                                    <option value="manual">Manual</option>
                                    <option value="automated">Automated</option>
                                    <option value="api">API</option>
                                </select>
                            </label>

                            <label>
                                Priority
                                <select value={priority} onChange={e => setPriority(e.target.value)}>
                                    {PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
                                </select>
                            </label>

                            <label>
                                Review Status
                                <select value={status} onChange={e => setStatus(e.target.value)}>
                                    <option value="Draft">Draft</option>
                                    <option value="Needs Review">Needs Review</option>
                                    <option value="Ready">Ready</option>
                                </select>
                            </label>
                        </div>
                    </div>

                    {/* Preconditions Editor */}
                    <div className="tc-form-section">
                        <div className="tc-form-label-row">
                            <span style={{ color: '#EDF1EE', fontSize: '0.82rem', fontWeight: 600 }}>Preconditions ({preconditions.length}/15)</span>
                            <button type="button" className="tc-text-link" onClick={handleAddPrecondition}>
                                <Plus size={13} /> Add Precondition
                            </button>
                        </div>
                        {preconditions.length === 0 ? (
                            <p className="tc-helper-text">No preconditions added. Add setup state required before execution.</p>
                        ) : (
                            <div className="tc-preconditions-list">
                                {preconditions.map((pre, pIdx) => (
                                    <div key={pIdx} className="tc-precondition-row">
                                        <span className="tc-precondition-index">{String(pIdx + 1).padStart(2, '0')}</span>
                                        <input
                                            value={pre}
                                            onChange={e => handleUpdatePrecondition(pIdx, e.target.value)}
                                            placeholder="e.g. User has an active verified account"
                                            maxLength={300}
                                            aria-label={`Precondition ${pIdx + 1}`}
                                        />
                                        <div className="tc-step-actions">
                                            <button type="button" onClick={() => handleMovePrecondition(pIdx, 'up')} disabled={pIdx === 0} aria-label="Move precondition up">
                                                <ArrowUp size={12} />
                                            </button>
                                            <button type="button" onClick={() => handleMovePrecondition(pIdx, 'down')} disabled={pIdx === preconditions.length - 1} aria-label="Move precondition down">
                                                <ArrowDown size={12} />
                                            </button>
                                            <button type="button" onClick={() => handleRemovePrecondition(pIdx)} aria-label="Remove precondition">
                                                <Trash2 size={12} />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Step-by-Step Execution Procedure */}
                    <div className="tc-steps-editor">
                        <div className="tc-steps-editor__head">
                            <h3>Test Steps ({steps.length})</h3>
                            <button type="button" className="tc-text-link" onClick={handleAddStep}>
                                <Plus size={13} /> Add Step
                            </button>
                        </div>

                        {steps.map((step, idx) => (
                            <div className="tc-step-editor" key={`step-${idx}`}>
                                <div className="tc-step-editor__top">
                                    <span className="tc-step-number">Step {String(idx + 1).padStart(2, '0')}</span>
                                    <div className="tc-step-actions">
                                        <button type="button" aria-label="Move step up" disabled={idx === 0} onClick={() => handleMoveStep(idx, 'up')} title="Move step up">
                                            <ArrowUp size={13} />
                                        </button>
                                        <button type="button" aria-label="Move step down" disabled={idx === steps.length - 1} onClick={() => handleMoveStep(idx, 'down')} title="Move step down">
                                            <ArrowDown size={13} />
                                        </button>
                                        <button type="button" aria-label="Remove step" disabled={steps.length <= 1} onClick={() => handleRemoveStep(idx)} title="Delete step">
                                            <Trash2 size={13} />
                                        </button>
                                    </div>
                                </div>

                                <label>
                                    Action *
                                    <textarea
                                        value={step.action}
                                        onChange={e => handleStepChange(idx, 'action', e.target.value)}
                                        rows={2}
                                        placeholder={`Step ${idx + 1} user action or API call...`}
                                        required
                                    />
                                </label>
                                <label>
                                    Expected Result *
                                    <textarea
                                        value={step.expected}
                                        onChange={e => handleStepChange(idx, 'expected', e.target.value)}
                                        rows={2}
                                        placeholder="Observable immediate outcome or assertion..."
                                        required
                                    />
                                </label>
                                <label>
                                    Test Data Reference
                                    <input
                                        value={step.testData || ''}
                                        onChange={e => handleStepChange(idx, 'testData', e.target.value)}
                                        placeholder="e.g. <valid_email> or payload key"
                                    />
                                </label>
                            </div>
                        ))}
                    </div>

                    {/* Structured Test Data */}
                    <div className="tc-form-section">
                        <div className="tc-form-label-row">
                            <span style={{ color: '#EDF1EE', fontSize: '0.82rem', fontWeight: 600 }}>Structured Test Data ({testDataStructured.length}/30)</span>
                            <button type="button" className="tc-text-link" onClick={handleAddDataRow}>
                                <Plus size={13} /> Add Data Item
                            </button>
                        </div>
                        {testDataStructured.length === 0 ? (
                            <p className="tc-helper-text">No structured data sets yet. Add valid, invalid, boundary, empty, or JSON payloads.</p>
                        ) : (
                            <div className="tc-data-editor-table">
                                <div className="tc-data-editor-head">
                                    <span>Data Name</span>
                                    <span>Value</span>
                                    <span>Data Type</span>
                                    <span>Usage</span>
                                    <span />
                                </div>
                                {testDataStructured.map((d, dIdx) => (
                                    <div key={dIdx} className="tc-data-editor-row">
                                        <input
                                            value={d.name}
                                            onChange={e => handleDataRowChange(dIdx, 'name', e.target.value)}
                                            placeholder="Name"
                                            maxLength={120}
                                        />
                                        <textarea
                                            rows={d.dataType === 'json' || d.dataType === 'object' ? 2 : 1}
                                            value={d.value}
                                            onChange={e => handleDataRowChange(dIdx, 'value', e.target.value)}
                                            placeholder="Value or placeholder"
                                            maxLength={500}
                                        />
                                        <select value={d.dataType} onChange={e => handleDataRowChange(dIdx, 'dataType', e.target.value)}>
                                            <option value="string">string</option>
                                            <option value="number">number</option>
                                            <option value="boolean">boolean</option>
                                            <option value="json">json</option>
                                            <option value="object">object</option>
                                        </select>
                                        <select value={d.classification} onChange={e => handleDataRowChange(dIdx, 'classification', e.target.value)}>
                                            <option value="valid">valid</option>
                                            <option value="invalid">invalid</option>
                                            <option value="boundary">boundary</option>
                                            <option value="empty">empty</option>
                                            <option value="sample">sample</option>
                                            <option value="reference">reference</option>
                                        </select>
                                        <button type="button" className="tc-icon-btn" onClick={() => handleRemoveDataRow(dIdx)} aria-label="Delete test data row">
                                            <Trash2 size={12} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Overall Expected Result */}
                    <div className="tc-form-section">
                        <label>
                            <div className="tc-form-label-row">
                                <span>Overall Expected Result *</span>
                                <span className="tc-char-count">{expectedResult.length}/600</span>
                            </div>
                            <textarea
                                value={expectedResult}
                                onChange={e => setExpectedResult(e.target.value)}
                                rows={3}
                                maxLength={600}
                                placeholder="Measurable overall expected outcome verifying this scenario..."
                                required
                            />
                            <span className="tc-helper-text">Overall end-of-test acceptance outcome (kept separate from individual step expectations).</span>
                        </label>
                    </div>

                    {/* Requirement Traceability */}
                    <div className="tc-form-section">
                        <div className="tc-form-label-row">
                            <span style={{ color: '#EDF1EE', fontSize: '0.82rem', fontWeight: 600 }}>Requirement Traceability ({requirementIds.length})</span>
                        </div>
                        {requirementIds.length === 0 ? (
                            <div className="tc-req-trace-row">
                                <div className="tc-req-trace-info">
                                    <code>Unlinked</code>
                                    <span className="tc-helper-text">No originating requirement linked to this case.</span>
                                </div>
                                <span className="tc-form-pill">Unlinked</span>
                            </div>
                        ) : (
                            <div className="tc-req-trace-list">
                                {requirementIds.map(rid => {
                                    const reqMatch = availableRequirements.find(r => r.id === rid);
                                    return (
                                        <div key={rid} className="tc-req-trace-row">
                                            <div className="tc-req-trace-info">
                                                <code>{rid}</code>
                                                {reqMatch?.title && <span className="tc-helper-text">{reqMatch.title}</span>}
                                            </div>
                                            <div className="tc-step-actions">
                                                <span className="tc-form-pill">Linked</span>
                                                <button type="button" onClick={() => handleUnlinkRequirement(rid)} aria-label={`Unlink ${rid}`}>
                                                    <X size={12} />
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                        <select
                            value={selectedAddReq}
                            onChange={e => handleLinkRequirement(e.target.value)}
                            aria-label="Link workspace requirement"
                        >
                            <option value="">+ Link a requirement from this suite...</option>
                            {availableRequirements
                                .filter(req => !requirementIds.includes(req.id))
                                .map(req => (
                                    <option key={req.id} value={req.id}>
                                        {req.id} — {req.title.length > 60 ? req.title.slice(0, 58) + '…' : req.title}
                                    </option>
                                ))}
                        </select>
                    </div>

                    {/* Tags */}
                    <div className="tc-form-section">
                        <label>
                            Tags ({tags.length}/10)
                            {tags.length > 0 && (
                                <div className="tc-tags-chips">
                                    {tags.map(t => (
                                        <span key={t} className="tc-tag-chip">
                                            #{t}
                                            <button type="button" onClick={() => handleRemoveTag(t)} aria-label={`Remove tag ${t}`}>
                                                <X size={10} />
                                            </button>
                                        </span>
                                    ))}
                                </div>
                            )}
                            <input
                                value={newTag}
                                onChange={e => { setNewTag(e.target.value); if (tagWarning) setTagWarning(''); }}
                                onKeyDown={e => {
                                    if (e.key === 'Enter') {
                                        e.preventDefault();
                                        handleAddTag(newTag);
                                    }
                                }}
                                placeholder="Add tag and press Enter (e.g. smoke, regression)..."
                                maxLength={30}
                            />
                            {tagWarning && <span style={{ color: '#E06C75', fontSize: '0.72rem' }}>{tagWarning}</span>}
                        </label>
                    </div>

                    {/* Automation Integration Section */}
                    {method === 'automated' && (
                        <div className="tc-form-grid" style={{ borderTop: '1px solid var(--tc-line)', paddingTop: '14px' }}>
                            <div className="wide" style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--tc-jade)' }}>
                                <Code size={14} />
                                <strong style={{ fontSize: '0.78rem' }}>Playwright Automation Configuration</strong>
                            </div>
                            <label>
                                Framework
                                <input value={framework} onChange={e => setFramework(e.target.value)} />
                            </label>
                            <label>
                                Script Reference
                                <input value={scriptRef} onChange={e => setScriptRef(e.target.value)} placeholder="tests/e2e/auth.spec.js#user-login" />
                            </label>
                            <label className="wide">
                                Playwright Script Function
                                <textarea
                                    value={scriptCode}
                                    onChange={e => setScriptCode(e.target.value)}
                                    rows={6}
                                    style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '0.75rem' }}
                                />
                            </label>
                        </div>
                    )}

                    {formError && (
                        <div className="tc-form-error" role="alert">
                            {formError}
                        </div>
                    )}

                    <footer>
                        <button type="button" onClick={handleSafeClose} disabled={isSaving}>
                            Cancel
                        </button>
                        <button type="button" disabled={isSaving || (isEdit && !isDirty)} onClick={() => handleSubmit('Draft')}>
                            {isSaving ? 'Saving…' : 'Save as Draft'}
                        </button>
                        <button type="submit" className="tc-primary" disabled={isSaving || (isEdit && !isDirty)}>
                            <Check size={14} />
                            {isSaving ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Test Case'}
                        </button>
                        <button type="button" className="tc-ready" disabled={isSaving || (isEdit && !isDirty)} onClick={() => handleSubmit('Ready')}>
                            Mark Ready
                        </button>
                    </footer>
                </form>
            </section>
        </div>,
        document.body
    );
};

export default TestCaseEditorModal;

