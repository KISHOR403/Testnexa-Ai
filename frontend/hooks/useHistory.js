import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { sessionService } from '../services/sessionService';

const BASE_STORAGE_KEY = 'autotestnexa_history';
const HISTORY_UPDATE_EVENT = 'historyUpdated';

// Build a per-user storage key so each account has its own local cache
const getStorageKey = (user) => {
    if (user?._id) return `${BASE_STORAGE_KEY}_${user._id}`;
    if (user?.id) return `${BASE_STORAGE_KEY}_${user.id}`;
    if (user?.email) return `${BASE_STORAGE_KEY}_${user.email}`;
    return BASE_STORAGE_KEY;
};

export const useHistory = () => {
    const { user, isAuthenticated } = useAuth();
    const [history, setHistory] = useState([]);
    const [isLoading, setIsLoading] = useState(false);

    const storageKey = getStorageKey(user);

    // Load real committed suites from backend only (zero localStorage/sessionStorage persistence)
    const loadHistory = useCallback(async () => {
        if (!isAuthenticated || !user) {
            setHistory([]);
            return;
        }

        try {
            setIsLoading(true);
            const response = await sessionService.list({ limit: 50, hasCases: true });
            if (response.success && Array.isArray(response.data)) {
                const remoteData = response.data
                    .map(item => {
                        const totalCases = item.summary?.total ?? (
                            (item.summary?.functional || 0) +
                            (item.summary?.negative || 0) +
                            (item.summary?.edge || 0) +
                            (item.summary?.nonFunctional || 0) +
                            (item.summary?.apiChecklist || 0) +
                            (item.summary?.api || 0)
                        );
                        const sData = item.suiteData || item.data || item.suite;
                        const hasValidCases = totalCases > 0 || (sData && typeof sData === 'object' && Object.keys(sData).length > 0 && (
                            (Array.isArray(sData.functional) && sData.functional.length > 0) ||
                            (Array.isArray(sData.negative) && sData.negative.length > 0) ||
                            (Array.isArray(sData.edge) && sData.edge.length > 0) ||
                            (Array.isArray(sData.nonFunctional) && sData.nonFunctional.length > 0) ||
                            (Array.isArray(sData.apiChecklist) && sData.apiChecklist.length > 0) ||
                            (Array.isArray(sData.api) && sData.api.length > 0) ||
                            (Array.isArray(sData.testCases) && sData.testCases.length > 0)
                        ));
                        if (!hasValidCases) return null;
                        if (String(item.status || '').toLowerCase() === 'draft') return null;

                        return {
                            id: item._id || item.id,
                            sessionId: item._id || item.id,
                            title: item.title || item.feature || 'Generated Suite',
                            feature: item.title || item.feature || 'Generated Suite',
                            requirement: item.requirement || '',
                            status: item.status || 'active',
                            context: item.context || 'web',
                            depth: item.depth || 'Standard',
                            settings: {
                                type: item.context || 'web',
                                level: item.depth || 'Standard',
                                testFocus: 'mixed'
                            },
                            totalCases,
                            summary: item.summary || {},
                            quality: item.quality || {},
                            currentVersion: item.currentVersion || 1,
                            date: item.updatedAt || item.createdAt,
                            createdAt: item.createdAt,
                            updatedAt: item.updatedAt,
                            data: sData || null,
                            suite: sData || null,
                            suiteData: sData || null,
                            isRemote: true
                        };
                    })
                    .filter(Boolean);

                setHistory(remoteData);
            }
        } catch (e) {
            console.warn('Backend session fetch notice:', e);
        } finally {
            setIsLoading(false);
        }
    }, [isAuthenticated, user]);

    // Load on mount + listen for updates across windows/components
    useEffect(() => {
        loadHistory();

        const handleUpdate = () => loadHistory();
        window.addEventListener(HISTORY_UPDATE_EVENT, handleUpdate);
        window.addEventListener('storage', handleUpdate);

        return () => {
            window.removeEventListener(HISTORY_UPDATE_EVENT, handleUpdate);
            window.removeEventListener('storage', handleUpdate);
        };
    }, [loadHistory]);

    const notifyUpdate = () => {
        window.dispatchEvent(new Event(HISTORY_UPDATE_EVENT));
    };

    // Refresh committed suites after backend generation (no client draft or localStorage writes)
    const saveToHistory = async () => {
        if (!isAuthenticated || !user) return;
        await loadHistory();
        notifyUpdate();
    };

    // Delete session
    const deleteFromHistory = async (id) => {
        try {
            if (id && typeof id === 'string') {
                await sessionService.delete(id);
            }
        } catch (err) {
            console.error('Failed to delete session on backend:', err);
        }

        setHistory(prev => prev.filter(item => item.id !== id && item.sessionId !== id));
        notifyUpdate();
    };

    // Archive session
    const archiveSession = async (id) => {
        try {
            await sessionService.update(id, { status: 'Archived' });
            await loadHistory();
            notifyUpdate();
        } catch (err) {
            console.error('Failed to archive session:', err);
        }
    };

    // Rename session
    const renameSession = async (id, newTitle) => {
        if (!newTitle || !newTitle.trim()) return;
        try {
            await sessionService.update(id, { title: newTitle.trim() });
            await loadHistory();
            notifyUpdate();
        } catch (err) {
            console.error('Failed to rename session:', err);
        }
    };

    // Filter recent active suites for sidebar display (only suites with at least one test case)
    const recentSessions = history
        .filter(item => (Number(item.totalCases) > 0) && String(item.status).toLowerCase() !== 'archived')
        .slice(0, 4);

    return {
        history,
        recentSessions,
        isLoading,
        loadHistory,
        saveToHistory,
        deleteFromHistory,
        archiveSession,
        renameSession
    };
};
