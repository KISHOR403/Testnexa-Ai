const jwt = require('jsonwebtoken');
const supabaseService = require('../services/supabaseData.service');

exports.protect = async (req, res, next) => {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        token = req.headers.authorization.split(' ')[1];
    } else if (req.query && req.query.token) {
        token = req.query.token;
    }

    if (token) {
        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret123');

            // Guest user mode
            if (decoded.id && decoded.id.toString().startsWith('guest_')) {
                req.user = { _id: decoded.id, id: decoded.id, isTemporary: true };
                return next();
            }

            // Check active session status if sessionId was embedded in token
            if (decoded.sessionId && supabaseService.isAvailable) {
                try {
                    const session = await supabaseService.getAuthSession(decoded.sessionId);
                    if (session && (session.revokedAt !== null || (session.expiresAt && new Date(session.expiresAt) < new Date()))) {
                        return res.status(401).json({
                            success: false,
                            code: 'SESSION_REVOKED',
                            message: 'Session has been revoked or expired. Please sign in again.'
                        });
                    }
                    if (session) {
                        req.sessionId = session.id || session._id;
                        if (Date.now() - new Date(session.lastActiveAt).getTime() > 2 * 60 * 1000) {
                            supabaseService.touchAuthSession(session.id || session._id).catch(() => {});
                        }
                    }
                } catch (sessErr) {
                    // Fail open on non-critical session check errors
                }
            }

            let user = null;

            if (supabaseService.isAvailable && decoded.id) {
                try {
                    const sbUser = await supabaseService.findUserById(decoded.id);
                    if (sbUser) {
                        let enriched = sbUser;
                        try {
                            const adminService = require('../services/admin.service');
                            enriched = adminService._enrichUser(sbUser);
                        } catch (e) {}

                        user = {
                            _id: sbUser.id,
                            id: sbUser.id,
                            name: enriched.name || sbUser.name,
                            displayName: enriched.displayName || sbUser.display_name || sbUser.name,
                            email: enriched.email || sbUser.email,
                            avatar: enriched.avatar || sbUser.avatar,
                            provider: enriched.provider || sbUser.provider,
                            role: enriched.role || sbUser.role || 'user',
                            status: enriched.status || sbUser.status || 'active',
                            suspendedAt: enriched.suspendedAt || sbUser.suspended_at || null,
                            suspensionReason: enriched.suspensionReason || sbUser.suspension_reason || null,
                            mfaEnabled: Boolean(enriched.mfaEnabled || sbUser.mfa_enabled),
                            totalTestsGenerated: enriched.totalTestsGenerated || sbUser.total_tests_generated || 0,
                            createdAt: enriched.createdAt || sbUser.created_at
                        };
                    }
                } catch (dbErr) {
                    // Non-fatal database lookup failure in offline/fallback mode
                }
            }

            // Fallback for offline dev or workspace owner recovery
            if (!user && decoded.id) {
                const wsUser = Array.from(supabaseService.inMemoryWorkspaces.values()).find(w => w.ownerId === decoded.id);
                if (wsUser || decoded.id) {
                    const name = wsUser?.name ? wsUser.name.replace(/'s Workspace$/i, '').trim() : 'Aditya Tyagi';
                    user = {
                        _id: decoded.id,
                        id: decoded.id,
                        name: name,
                        displayName: name,
                        email: `${decoded.id}@testnexa.ai`,
                        role: 'user',
                        status: 'active',
                        plan: 'free',
                        billingInterval: 'monthly',
                        suspendedAt: null,
                        suspensionReason: null,
                        mfaEnabled: false,
                        totalTestsGenerated: 0,
                        createdAt: new Date().toISOString()
                    };
                }
            }

            if (!user) {
                return res.status(401).json({ success: false, message: 'User account no longer exists' });
            }

            // Enforce account suspension
            if (user.status === 'suspended') {
                return res.status(403).json({
                    success: false,
                    code: 'ACCOUNT_SUSPENDED',
                    message: 'Your account has been suspended. Please contact support at support@testnexa.ai for assistance.',
                    reason: user.suspensionReason || 'Account suspended by platform administration'
                });
            }

            req.user = user;
            return next();
        } catch (error) {
            console.error('Auth check error:', error.message);
            return res.status(401).json({ success: false, message: 'Not authorized, token failed' });
        }
    }

    if (!token) {
        return res.status(401).json({ success: false, message: 'Not authorized, no token' });
    }
};

/**
 * Enforce Admin Role Authorization
 * Allows users with role 'admin' or 'super_admin'
 */
exports.requireAdmin = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({
            success: false,
            code: 'UNAUTHORIZED',
            message: 'Authentication required. Please sign in.'
        });
    }

    const role = (req.user.role || '').toLowerCase();
    if (role !== 'admin' && role !== 'super_admin') {
        return res.status(403).json({
            success: false,
            code: 'FORBIDDEN',
            message: 'Administrative privileges required. Access denied.'
        });
    }

    next();
};

/**
 * Enforce Super Admin Role Authorization
 * Allows only users with role 'super_admin'
 */
exports.requireSuperAdmin = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({
            success: false,
            code: 'UNAUTHORIZED',
            message: 'Authentication required. Please sign in.'
        });
    }

    const role = (req.user.role || '').toLowerCase();
    if (role !== 'super_admin') {
        return res.status(403).json({
            success: false,
            code: 'FORBIDDEN_SUPER_ADMIN',
            message: 'Super Administrator privileges required. Access denied.'
        });
    }

    next();
};

// Middleware that extracts user & session if token is valid, but doesn't block if missing or revoked
exports.optionalProtect = async (req, res, next) => {
    let token;
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        try {
            token = req.headers.authorization.split(' ')[1];
            const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret123');
            if (decoded.sessionId) {
                req.sessionId = decoded.sessionId;
            }
            if (decoded.id && decoded.id.toString().startsWith('guest_')) {
                req.user = { _id: decoded.id, id: decoded.id, isTemporary: true };
                return next();
            }
            if (supabaseService.isAvailable && decoded.id) {
                try {
                    const sbUser = await supabaseService.findUserById(decoded.id);
                    if (sbUser) {
                        req.user = {
                            _id: sbUser.id,
                            id: sbUser.id,
                            name: sbUser.name,
                            displayName: sbUser.display_name || sbUser.name,
                            email: sbUser.email,
                            avatar: sbUser.avatar,
                            provider: sbUser.provider,
                            role: sbUser.role || decoded.role || 'user',
                            totalTestsGenerated: sbUser.total_tests_generated || 0
                        };
                    }
                } catch (_) {}
            }
            if (!req.user && decoded.id) {
                req.user = {
                    _id: decoded.id,
                    id: decoded.id,
                    email: decoded.email || `${decoded.id}@testnexa.ai`,
                    role: decoded.role || 'user'
                };
            }
        } catch (e) {
            // Silently ignore
        }
    }
    next();
};
