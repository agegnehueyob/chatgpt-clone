import "dotenv/config";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
});

try {
    const response = await ai.models.generateContent({
        model: process.env.GEMINI_MODEL_NAME || "gemini-3.5-flash-lite",
        contents: "Reply with OK",
    });

    console.log("Gemini API works!");
    console.log(response.text);
} catch (error) {
    console.error("Gemini test failed:");
    console.error(error);
}
