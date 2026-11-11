import express from "express";
import {
    createConversationController,
    getConversationController,
} from "./controller/chat.controller.js";
const chatRouter = express.Router();

// POST /api/chat/conversations
chatRouter.post("/conversations", createConversationController);

// GET /api/chat/conversations
chatRouter.get("/conversations", getConversationController);

export default chatRouter;
