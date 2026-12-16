import "dotenv/config";

import crypto from "node:crypto";
import express from "express";
import db from "./db/db.config.js";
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

if (isProduction) {
    app.set("trust proxy", 1);
}

const MySQLStore = MySQLSession(session);
const sessionStore = new MySQLStore({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_DATABASE,
    createDatabaseTable: true,
    clearExpired: true,
    checkExpirationInterval: 15 * 60 * 1000,
});

const sessionMaxAge = Number(process.env.SESSION_MAX_AGE_MS) ||
    24 * 60 * 60 * 1000;
const sessionSecret = process.env.SESSION_SECRET ||
    (isProduction ? null : crypto.randomBytes(32).toString("hex"));

if (
    isProduction &&
    (!sessionSecret ||
        sessionSecret === "replace_with_a_long_random_secret")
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

app.use((req, res, next) => {
    if (!req.session.visitorId) {
        req.session.visitorId = crypto.randomBytes(32).toString("hex");
    }
    next();
});

app.use("/api/chat", (req, res, next) => {
    if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
        const origin = req.get("origin");
        const referer = req.get("referer");
        const requestOrigin = origin ||
            (referer ? new URL(referer).origin : undefined);

        if (requestOrigin && !allowedOrigins.includes(requestOrigin)) {
            return res.status(403).json({
                status: false,
                message: "Cross-site request blocked.",
            });
        }
    }
    next();
});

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
app.use("/api", mainRouter);

// Final middleware for error handling
app.use(errorHandler);

async function startServer() {
    try {
        const connection = await db.getConnection();
        connection.release();

        const PORT = process.env.PORT || 3777;

        app.listen(PORT, () => {
            console.log(`Server is running on port ${PORT}`);
        });
    } catch (error) {
        console.log("Error running server:", error);
    }
}

startServer();
