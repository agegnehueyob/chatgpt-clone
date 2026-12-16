import db from "../../../../db/db.config.js";
import { GoogleGenAI } from "@google/genai";

const GEMINI_MODEL = process.env.GEMINI_MODEL_NAME || "gemini-3.5-flash-lite";
const HISTORY_MESSAGE_LIMIT =
    Number(process.env.AI_HISTORY_MESSAGE_LIMIT) || 20;
const MAX_INPUT_TOKENS = Number(process.env.AI_MAX_INPUT_TOKENS) || 50000;
const MAX_OUTPUT_TOKENS = Number(process.env.AI_MAX_OUTPUT_TOKENS) || 4096;
const SYSTEM_RESERVED_TOKENS =
    Number(process.env.AI_SYSTEM_RESERVED_TOKENS) || 2000;

const SYSTEM_INSTRUCTION = `
You are a helpful assistant that only answers questions related to
programming, software engineering, computer science, and information
technology.

If the user asks a question outside these topics, politely explain that
you specialize in programming and technology topics and encourage them
to ask a related question.
`;

const geminiClient = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
});

// Gemini retry configuration
const MAX_GEMINI_ATTEMPTS = 3;
const RETRY_DELAYS = [1000, 2000];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const isRetryableGeminiError = (error) => {
    const status = Number(error?.status ?? error?.statusCode ?? error?.code);

    const retryableStatuses = [408, 429, 500, 502, 503, 504];

    if (retryableStatuses.includes(status)) {
        return true;
    }

    const code = String(error?.code || "").toUpperCase();

    const retryableCodes = [
        "UNAVAILABLE",
        "RESOURCE_EXHAUSTED",
        "DEADLINE_EXCEEDED",
        "INTERNAL",
        "ECONNRESET",
        "ETIMEDOUT",
        "EAI_AGAIN",
    ];

    return retryableCodes.includes(code);
};

const estimateTokens = (text) =>
    Math.max(1, Math.ceil(String(text || "").length / 4));

const countTextTokens = async (text) => {
    try {
        const result = await geminiClient.models.countTokens({
            model: GEMINI_MODEL,
            contents: [
                {
                    role: "user",
                    parts: [{ text: String(text || "") }],
                },
            ],
        });

        const count = Number(result.totalTokens);

        if (Number.isFinite(count) && count >= 0) {
            return count;
        }
    } catch (error) {
        // Fallback estimation keeps the request bounded if counting is unavailable.
    }

    return estimateTokens(text);
};

// Fetch recent conversations
export const getRecentConversationRows = async (limit = 100, visitorId) => {
    if (!visitorId) {
        const error = new Error("Anonymous session is required.");
        error.status = 401;
        throw error;
    }

    const normalizedLimit = Number.parseInt(limit, 10);

    const safeLimit =
        Number.isSafeInteger(normalizedLimit) && normalizedLimit > 0
            ? Math.min(normalizedLimit, 100)
            : 100;

    // Use a validated integer directly in LIMIT for TiDB compatibility.
    // visitorId remains parameterized.
    const [rows] = await db.query(
        `SELECT id, role, content, token_count, created_at
         FROM conversations
         WHERE visitor_id = ?
         ORDER BY id DESC
         LIMIT ${safeLimit}`,
        [visitorId],
    );

    return {
        conversations: rows.reverse().map((row) => ({
            id: row.id,
            role: row.role,
            content: row.content,
            tokenCount: Number(row.token_count || 0),
            createdAt: row.created_at,
        })),
    };
};

// Generate assistant response using Gemini
const generateAssistantAnswer = async ({ historyRows, question }) => {
    const formattedHistory = historyRows.map((row) => ({
        role: row.role === "assistant" ? "model" : "user",
        parts: [{ text: row.content }],
    }));

    for (let attempt = 1; attempt <= MAX_GEMINI_ATTEMPTS; attempt++) {
        try {
            const chat = geminiClient.chats.create({
                model: GEMINI_MODEL,
                config: {
                    maxOutputTokens: MAX_OUTPUT_TOKENS,
                    temperature: 0.5,
                    systemInstruction: SYSTEM_INSTRUCTION,
                },
                history: formattedHistory,
            });

            const result = await chat.sendMessage({
                message: question,
            });

            return {
                text: result.text,
            };
        } catch (error) {
            const shouldRetry =
                isRetryableGeminiError(error) && attempt < MAX_GEMINI_ATTEMPTS;

            if (!shouldRetry) {
                throw error;
            }

            const delay = RETRY_DELAYS[attempt - 1];

            console.warn(
                `Gemini request failed (attempt ${attempt}/${MAX_GEMINI_ATTEMPTS}). ` +
                    `Retrying in ${delay}ms...`,
            );

            await sleep(delay);
        }
    }
};

// Fetch a specific message
const getMessageById = async (messageId, visitorId) => {
    const [rows] = await db.execute(
        `SELECT id, role, content, token_count, created_at
         FROM conversations
         WHERE id = ? AND visitor_id = ?
         LIMIT 1`,
        [messageId, visitorId],
    );

    if (!rows[0]) {
        return null;
    }

    return {
        id: rows[0].id,
        role: rows[0].role,
        content: rows[0].content,
        tokenCount: Number(rows[0].token_count || 0),
        createdAt: rows[0].created_at,
    };
};

// Create a new conversation
export async function createConversationService(conversationData) {
    let insertedUserMessageId = null;
    let insertedAssistantMessageId = null;

    try {
        const { question, visitorId } = conversationData;

        if (!question || !question.trim()) {
            const error = new Error("Question is required");
            error.status = 400;
            throw error;
        }

        if (!visitorId) {
            const error = new Error("Anonymous session is required.");
            error.status = 401;
            throw error;
        }

        const trimmedQuestion = question.trim();

        if (trimmedQuestion.length > 12000) {
            const error = new Error("Question is too long.");
            error.status = 400;
            throw error;
        }

        const recentResult = await getRecentConversationRows(
            HISTORY_MESSAGE_LIMIT,
            visitorId,
        );

        const questionTokens = await countTextTokens(trimmedQuestion);
        const systemTokens = await countTextTokens(SYSTEM_INSTRUCTION);

        const availableHistoryTokens = Math.max(
            0,
            MAX_INPUT_TOKENS -
                Math.max(SYSTEM_RESERVED_TOKENS, systemTokens) -
                questionTokens -
                MAX_OUTPUT_TOKENS,
        );

        const historyRows = [];
        let usedHistoryTokens = 0;

        for (const row of [...recentResult.conversations].reverse()) {
            const rowTokens = await countTextTokens(row.content);

            if (usedHistoryTokens + rowTokens <= availableHistoryTokens) {
                historyRows.unshift(row);
                usedHistoryTokens += rowTokens;
            }
        }

        const [result] = await db.execute(
            `INSERT INTO conversations(role, content, token_count, visitor_id)
             VALUES ("user", ?, ?, ?)`,
            [trimmedQuestion, questionTokens, visitorId],
        );

        insertedUserMessageId = result.insertId;

        const { text } = await generateAssistantAnswer({
            historyRows,
            question: trimmedQuestion,
        });

        if (!text || !text.trim()) {
            const error = new Error("Gemini returned an empty response.");
            error.status = 502;
            throw error;
        }

        const assistantTokens = await countTextTokens(text);

        const [assistantResult] = await db.execute(
            `INSERT INTO conversations(role, content, token_count, visitor_id)
             VALUES ("assistant", ?, ?, ?)`,
            [text.trim(), assistantTokens, visitorId],
        );

        insertedAssistantMessageId = assistantResult.insertId;

        const userConversation = await getMessageById(
            insertedUserMessageId,
            visitorId,
        );

        const assistantConversation = await getMessageById(
            assistantResult.insertId,
            visitorId,
        );

        return {
            userConversation,
            assistantConversation,
        };
    } catch (error) {
        if (insertedAssistantMessageId) {
            try {
                await db.execute(
                    "DELETE FROM conversations WHERE id = ? AND visitor_id = ?",
                    [insertedAssistantMessageId, conversationData.visitorId],
                );
            } catch (cleanupError) {
                error.recoveryError = cleanupError.message;
            }
        }

        if (insertedUserMessageId) {
            try {
                await db.execute(
                    "DELETE FROM conversations WHERE id = ? AND visitor_id = ?",
                    [insertedUserMessageId, conversationData.visitorId],
                );
            } catch (cleanupError) {
                error.recoveryError = cleanupError.message;
            }
        }

        if (!error.status) {
            const message = String(error.message || "").toLowerCase();

            error.status =
                error.statusCode === 401 ||
                error.statusCode === 403 ||
                error.code === 401 ||
                error.code === 403 ||
                message.includes("gemini") ||
                message.includes("api") ||
                message.includes("permission denied")
                    ? 502
                    : 500;
        }

        throw error;
    }
}
