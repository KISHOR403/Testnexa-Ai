const { GoogleGenerativeAI } = require('@google/generative-ai');
const aiConfig = require('../config/ai.config');
const logger = require('../utils/logger');
const { AIServiceError } = require('../utils/errors');
const { SYSTEM_PROMPT } = require('./prompt.service');

// Initialize Gemini
const genAI = new GoogleGenerativeAI(aiConfig.gemini.apiKey);

function createAbortError(message = 'Operation aborted by client or timeout') {
    const err = new Error(message);
    err.name = 'AbortError';
    err.code = 'ABORT_ERR';
    err.statusCode = 499;
    return err;
}

function withAbortSignal(promise, signal) {
    if (!signal) return promise;
    if (signal.aborted) {
        return Promise.reject(createAbortError(signal.reason?.message || 'Generation aborted'));
    }
    return new Promise((resolve, reject) => {
        const onAbort = () => {
            reject(createAbortError(signal.reason?.message || 'Generation aborted'));
        };
        signal.addEventListener('abort', onAbort, { once: true });
        promise.then(
            (val) => {
                signal.removeEventListener('abort', onAbort);
                resolve(val);
            },
            (err) => {
                signal.removeEventListener('abort', onAbort);
                reject(err);
            }
        );
    });
}

function abortableDelay(ms, signal) {
    if (signal?.aborted) {
        return Promise.reject(createAbortError());
    }
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
            if (signal) signal.removeEventListener('abort', onAbort);
            resolve();
        }, ms);
        const onAbort = () => {
            clearTimeout(timer);
            reject(createAbortError());
        };
        if (signal) {
            signal.addEventListener('abort', onAbort, { once: true });
        }
    });
}

// OpenAI Integration (used directly or as fallback when Gemini fails)
const callOpenAI = async (prompt, options = {}) => {
    const axios = require('axios');
    if (options.signal?.aborted) {
        throw createAbortError();
    }
    if (!aiConfig.openai.apiKey) {
        throw new AIServiceError('OpenAI API key is not configured');
    }
    try {
        const response = await axios.post(
            'https://api.openai.com/v1/chat/completions',
            {
                model: options.model || aiConfig.openai.model,
                messages: [
                    {
                        role: 'system',
                        content: options.systemPrompt || SYSTEM_PROMPT,
                    },
                    {
                        role: 'user',
                        content: prompt,
                    },
                ],
                max_tokens: options.maxTokens || aiConfig.openai.maxTokens,
                temperature: options.temperature ?? aiConfig.openai.temperature,
            },
            {
                headers: {
                    'Authorization': `Bearer ${aiConfig.openai.apiKey}`,
                    'Content-Type': 'application/json',
                },
                signal: options.signal,
            }
        );

        const content = response.data?.choices?.[0]?.message?.content;
        logger.info('OpenAI raw response received', { chars: content ? content.length : 0 });
        return content;
    } catch (error) {
        if (options.signal?.aborted || error.name === 'CanceledError' || error.name === 'AbortError') {
            throw createAbortError();
        }
        logger.error('OpenAI API error', { message: error.response?.data?.error?.message || error.message });
        throw new AIServiceError(`OpenAI API failed: ${error.response?.data?.error?.message || error.message}`);
    }
};

// Gemini Integration (Using official @google/generative-ai SDK)
const callGemini = async (prompt, options = {}) => {
    if (options.signal?.aborted) {
        throw createAbortError();
    }
    try {
        const modelName = options.model || aiConfig.gemini.model || 'gemini-2.5-flash';
        logger.info('Calling Gemini model', { modelName });

        const model = genAI.getGenerativeModel({
            model: modelName,
            systemInstruction: options.systemPrompt || SYSTEM_PROMPT
        });

        const generationConfig = {
            maxOutputTokens: options.maxTokens || aiConfig.gemini.maxTokens,
            temperature: options.temperature ?? aiConfig.gemini.temperature,
            responseMimeType: 'application/json',
        };

        if (modelName.includes('2.5')) {
            generationConfig.thinkingConfig = { thinkingBudget: 2048 };
        }

        const requestOptions = options.signal ? { signal: options.signal } : undefined;
        const result = await withAbortSignal(
            model.generateContent(
                {
                    contents: [{ role: 'user', parts: [{ text: prompt }] }],
                    generationConfig,
                },
                requestOptions
            ),
            options.signal
        );
        const response = await result.response;
        const text = response.text();

        logger.info('Gemini raw response received', { chars: text ? text.length : 0 });

        if (text) {
            return text;
        }
        throw new Error('Invalid response format from Gemini API: response.text is empty');
    } catch (error) {
        if (options.signal?.aborted || error.name === 'AbortError') {
            throw createAbortError();
        }
        logger.error('Gemini API error', { message: error.message });

        const aiError = new AIServiceError(`Gemini API failed: ${error.message}`);
        if (error.message.includes('429') || error.message.includes('RESOURCE_EXHAUSTED')) {
            aiError.statusCode = 429;
        }
        throw aiError;
    }
};

// Main AI Service Function with Abort Support, Retry Logic, and OpenAI Fallback
const callAI = async (prompt, options = {}) => {
    const provider = aiConfig.provider;
    const maxRetries = options.maxRetries ?? 3;
    const baseRetryDelay = 1000;

    if (options.signal?.aborted) {
        throw createAbortError();
    }

    let primaryError = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        if (options.signal?.aborted) {
            throw createAbortError();
        }
        try {
            if (provider === 'gemini') {
                return await callGemini(prompt, options);
            } else if (provider === 'openai') {
                return await callOpenAI(prompt, options);
            }
            throw new AIServiceError(`Unknown AI provider: ${provider}`);
        } catch (error) {
            if (error.name === 'AbortError' || options.signal?.aborted) {
                throw error;
            }
            primaryError = error;
            const isRateLimit = error.statusCode === 429 || error.message.includes('429') || error.message.includes('Quota exceeded');

            logger.warn('AI call attempt failed', { provider, attempt, maxRetries, statusCode: error.statusCode || 500 });

            if (attempt === maxRetries) break;

            const delay = isRateLimit
                ? Math.max(baseRetryDelay * 2, 5000) * Math.pow(1.5, attempt - 1)
                : baseRetryDelay * attempt;

            await abortableDelay(delay, options.signal);
        }
    }

    // OpenAI fallback when primary is Gemini and OpenAI API key is available
    if (provider === 'gemini' && aiConfig.openai.apiKey && !options.signal?.aborted) {
        logger.warn('Primary Gemini provider failed; attempting OpenAI fallback');
        return await callOpenAI(prompt, options);
    }

    throw primaryError;
};

module.exports = {
    callAI,
    callGemini,
    callOpenAI
};
