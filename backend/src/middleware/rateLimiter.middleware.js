const { RateLimitError } = require('../utils/errors');
const logger = require('../utils/logger');

// Store request timestamps: key -> array of timestamps (ms)
const requestMap = new Map();

// Periodic cleanup of stale entries every 10 minutes
setInterval(() => {
    const now = Date.now();
    const windowMs = 5 * 60 * 1000;
    for (const [key, timestamps] of requestMap.entries()) {
        const valid = timestamps.filter(t => now - t < windowMs);
        if (valid.length === 0) {
            requestMap.delete(key);
        } else {
            requestMap.set(key, valid);
        }
    }
}, 10 * 60 * 1000).unref();

/**
 * Creates a sliding-window rate limiter middleware.
 * @param {Object} options
 * @param {number} options.windowMs - Time window in milliseconds (default: 5 min)
 * @param {number} options.max - Maximum requests per window (default: 30)
 * @param {string} options.message - Custom error message
 */
const createRateLimiter = ({
    windowMs = 5 * 60 * 1000,
    max = 30,
    message = 'Too many Copilot analysis requests. Please wait a moment before trying again.'
} = {}) => {
    return (req, res, next) => {
        const key = (req.user?._id || req.user?.id || req.ip || 'unknown').toString();
        const now = Date.now();

        const timestamps = (requestMap.get(key) || []).filter(t => now - t < windowMs);

        if (timestamps.length >= max) {
            const oldest = timestamps[0];
            const retryAfterSec = Math.ceil((windowMs - (now - oldest)) / 1000);

            res.setHeader('Retry-After', retryAfterSec);
            logger.warn(`Copilot rate limit exceeded for ${key}`, {
                requests: timestamps.length,
                retryAfterSec
            });

            return res.status(429).json({
                success: false,
                code: 'RATE_LIMIT_ERROR',
                message,
                retryAfter: retryAfterSec
            });
        }

        timestamps.push(now);
        requestMap.set(key, timestamps);
        next();
    };
};

const activeStreams = new Set();
const copilotHourlyMap = new Map();
const copilotDailyMap = new Map();

/**
 * Multi-tier sliding window rate limiter for Copilot Chat:
 * - 30 messages per hour
 * - 150 messages per day
 * Returns 429 { code: 'RATE_LIMITED', retryAfter }
 */
const copilotChatRateLimiter = (req, res, next) => {
    const key = (req.user?._id || req.user?.id || req.ip || 'unknown').toString();
    const now = Date.now();

    const HOUR_MS = 60 * 60 * 1000;
    const DAY_MS = 24 * 60 * 60 * 1000;

    // Check hourly limit (30 / hr)
    const hourly = (copilotHourlyMap.get(key) || []).filter(t => now - t < HOUR_MS);
    if (hourly.length >= 30) {
        const oldest = hourly[0];
        const retryAfterSec = Math.max(1, Math.ceil((HOUR_MS - (now - oldest)) / 1000));
        res.setHeader('Retry-After', retryAfterSec);
        return res.status(429).json({
            code: 'RATE_LIMITED',
            message: 'Hourly Copilot message limit exceeded (30 messages/hour).',
            retryAfter: retryAfterSec
        });
    }

    // Check daily limit (150 / day)
    const daily = (copilotDailyMap.get(key) || []).filter(t => now - t < DAY_MS);
    if (daily.length >= 150) {
        const oldest = daily[0];
        const retryAfterSec = Math.max(1, Math.ceil((DAY_MS - (now - oldest)) / 1000));
        res.setHeader('Retry-After', retryAfterSec);
        return res.status(429).json({
            code: 'RATE_LIMITED',
            message: 'Daily Copilot message limit exceeded (150 messages/day).',
            retryAfter: retryAfterSec
        });
    }

    hourly.push(now);
    daily.push(now);
    copilotHourlyMap.set(key, hourly);
    copilotDailyMap.set(key, daily);

    next();
};

/**
 * Concurrency limiter: Exactly 1 concurrent active stream per user
 */
const copilotConcurrencyLimiter = (req, res, next) => {
    const key = (req.user?._id || req.user?.id || req.ip || 'unknown').toString();

    if (activeStreams.has(key)) {
        res.setHeader('Retry-After', 2);
        return res.status(429).json({
            code: 'RATE_LIMITED',
            message: 'A Copilot generation is already running for your account. Please wait for it to complete.',
            retryAfter: 2
        });
    }

    activeStreams.add(key);

    const cleanup = () => {
        activeStreams.delete(key);
    };

    res.on('finish', cleanup);
    res.on('close', cleanup);

    next();
};

const copilotFeedbackRateLimiter = createRateLimiter({
    windowMs: 60 * 60 * 1000,
    max: 30,
    message: 'Too many feedback submissions. Please wait before submitting more feedback.'
});

const copilotRateLimiter = createRateLimiter({
    windowMs: 5 * 60 * 1000,
    max: 40,
    message: 'Too many Copilot requests. Please wait a few moments before trying again.'
});

const authLoginRateLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: 'Too many sign-in attempts. Please wait 15 minutes before trying again.'
});

const authRegisterRateLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: 'Too many account creation attempts. Please wait a while before trying again.'
});

const authPasswordResetRateLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: 'Too many password reset requests. Please wait 15 minutes before trying again.'
});

const contactRateLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: 'Too many message submissions from this connection. Please wait 15 minutes before trying again.'
});

const authExportRateLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: 'Too many data export requests. Please wait 15 minutes before trying again.'
});

const supportRateLimiter = createRateLimiter({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 5,
    message: 'Support request rate limit exceeded (maximum 5 requests per hour). Please wait before submitting another request.'
});

const helpFeedbackRateLimiter = createRateLimiter({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 20,
    message: 'Too many feedback submissions. Please wait before submitting more feedback.'
});

const helpSearchMissRateLimiter = createRateLimiter({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 30,
    message: 'Search query logging rate limit exceeded. Please wait a moment.'
});

const generationRateLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: parseInt(process.env.GENERATION_RATE_LIMIT_MAX, 10) || 20,
    message: 'Generation rate limit exceeded. Please wait before generating another test suite.'
});

module.exports = {
    createRateLimiter,
    copilotRateLimiter,
    copilotChatRateLimiter,
    copilotConcurrencyLimiter,
    copilotFeedbackRateLimiter,
    authLoginRateLimiter,
    authRegisterRateLimiter,
    authPasswordResetRateLimiter,
    contactRateLimiter,
    authExportRateLimiter,
    supportRateLimiter,
    helpFeedbackRateLimiter,
    helpSearchMissRateLimiter,
    generationRateLimiter
};
