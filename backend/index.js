import "dotenv/config";

import crypto from "node:crypto";
import express from "express";
import db, { databaseConfig } from "./db/db.config.js";
import mainRouter from "./src/api/main.routes.js";
import cors from "cors";
import session from "express-session";
import MySQLSession from "express-mysql-session";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { errorHandler } from "./src/middleware/error.handler.js";

const app = express();

const isProduction = process.env.NODE_ENV === "production";

const allowedOrigins = [
    "http://localhost:5173",
    process.env.FRONTEND_URL,
].filter(Boolean);

// CORS configuration
app.use(
    cors({
        origin(origin, callback) {
            if (!origin || allowedOrigins.includes(origin)) {
                callback(null, true);
                return;
            }

            callback(new Error("Origin not allowed by CORS"));
        },
        credentials: true,
    }),
);

app.use(helmet());
app.use(express.json());

// Trust proxy in production
if (isProduction) {
    app.set("trust proxy", 1);
}

// MySQL session store
const MySQLStore = MySQLSession(session);

const sessionStore = new MySQLStore(
    {
        createDatabaseTable: true,
        clearExpired: true,
        checkExpirationInterval: 15 * 60 * 1000,
    },
    db,
);

// Session configuration
const sessionMaxAge =
    Number(process.env.SESSION_MAX_AGE_MS) || 24 * 60 * 60 * 1000;

const sessionSecret =
    process.env.SESSION_SECRET ||
    (isProduction ? null : crypto.randomBytes(32).toString("hex"));

if (
    isProduction &&
    (!sessionSecret || sessionSecret === "replace_with_a_long_random_secret")
) {
    throw new Error("A strong SESSION_SECRET is required in production.");
}

app.use(
    session({
        secret: sessionSecret,
        name: "chat_visitor",
        store: sessionStore,
        resave: false,
        saveUninitialized: true,
        rolling: true,
        cookie: {
            httpOnly: true,
            secure: isProduction,
            sameSite: isProduction ? "none" : "lax",
            maxAge: sessionMaxAge,
        },
    }),
);

// Generate anonymous visitor ID
app.use((req, res, next) => {
    if (!req.session.visitorId) {
        req.session.visitorId = crypto.randomBytes(32).toString("hex");
    }

    next();
});

// Protect chat routes against cross-site requests
app.use("/api/chat", (req, res, next) => {
    if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
        const origin = req.get("origin");
        const referer = req.get("referer");

        const requestOrigin =
            origin || (referer ? new URL(referer).origin : undefined);

        if (requestOrigin && !allowedOrigins.includes(requestOrigin)) {
            return res.status(403).json({
                status: false,
                message: "Cross-site request blocked.",
            });
        }
    }

    next();
});

// Chat rate limiter
const chatLimiter = rateLimit({
    windowMs: Number(process.env.CHAT_RATE_WINDOW_MS) || 60 * 1000,
    limit: Number(process.env.CHAT_RATE_LIMIT) || 30,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: {
        status: false,
        message: "Too many chat requests. Please try again later.",
    },
});

app.use("/api/chat", chatLimiter);

// API routes
app.use("/api", mainRouter);

// Final error handling middleware
app.use(errorHandler);

// Start server
async function startServer() {
    try {
        const connection = await db.getConnection();
        connection.release();

        const PORT = process.env.PORT || 3777;

        app.listen(PORT, () => {
            console.log(`Server is running on port ${PORT}`);
            console.log(
                `Database: ${
                    process.env.DATABASE_PROVIDER === "tidb"
                        ? "TiDB Cloud"
                        : "Local MySQL"
                }`,
            );
        });
    } catch (error) {
        console.error("Error running server:", error);
        process.exit(1);
    }
}

startServer();
