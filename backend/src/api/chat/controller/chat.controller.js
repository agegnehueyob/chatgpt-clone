import {
    createConversationService,
    getRecentConversationRows,
} from "../service/chat.service.js";

export async function createConversationController(req, res, next) {
    try {
        const { question } = req.body;

        const result = await createConversationService({
            question,
            visitorId: req.session.visitorId,
        });

        res.status(201).json({
            success: true,
            message: "Conversation created successfully.",
            data: result,
        });
    } catch (error) {
        next(error);
    }
}

export async function getConversationController(req, res, next) {
    try {
        const result = await getRecentConversationRows(
            100,
            req.session.visitorId,
        );

        res.status(200).json({
            success: true,
            message: "Conversations fetched successfully.",
            data: result,
        });
    } catch (error) {
        next(error);
    }
}
