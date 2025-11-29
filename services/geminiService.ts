import { GoogleGenAI, Type } from "@google/genai";

let globalApiKey = '';

export const setGlobalApiKey = (key: string) => {
    globalApiKey = key;
};

const getGlobalApiKey = () => {
    return globalApiKey || process.env.API_KEY || '';
}

const getAI = () => {
    const key = getGlobalApiKey();
    if (!key) throw new Error("API Key chưa được thiết lập");
    return new GoogleGenAI({ apiKey: key });
};

export const createChatSession = () => {
    const ai = getAI();
    return ai.chats.create({
        model: 'gemini-2.5-flash',
        config: {
            systemInstruction: 'Bạn là một trợ lý AI hữu ích và thân thiện.',
        },
    });
};

// --- FEATURE: NANO BANANA IMAGE EDITING ---
export const editImage = async (base64Image: string, mimeType: string, prompt: string) => {
    const ai = getAI();
    // Using gemini-2.5-flash-image for editing
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
            parts: [
                {
                    inlineData: {
                        mimeType: mimeType,
                        data: base64Image
                    }
                },
                {
                    text: prompt
                }
            ]
        }
    });

    // Parse response for image and text
    let imageBase64: string | undefined;
    let text = "";

    if (response.candidates && response.candidates[0].content && response.candidates[0].content.parts) {
        for (const part of response.candidates[0].content.parts) {
            if (part.inlineData) {
                imageBase64 = part.inlineData.data;
            } else if (part.text) {
                text += part.text;
            }
        }
    }
    
    // Fallback if text is empty but image exists
    if (!text && imageBase64) text = "Đã chỉnh sửa hình ảnh theo yêu cầu.";
    
    return { text, imageBase64 };
};

// --- FEATURE: THINKING MODE ---
export const thinkingChat = async (prompt: string) => {
    const ai = getAI();
    // Using gemini-3-pro-preview with thinking budget
    const response = await ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents: prompt,
        config: {
            // Max thinking budget for gemini-3-pro is 32768
            thinkingConfig: { thinkingBudget: 32768 }
            // Note: maxOutputTokens should NOT be set when using thinkingConfig
        }
    });

    return response.text || "Không có phản hồi.";
};

export const searchGrounding = async (prompt: string) => {
    const ai = getAI();
    const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: {
            tools: [{ googleSearch: {} }]
        }
    });
    
    return {
        text: response.text || "Không tìm thấy thông tin.",
        groundingChunks: response.candidates?.[0]?.groundingMetadata?.groundingChunks
    };
};

export const generatePromptSuggestions = async (seed: string, count: number, imageBase64?: string, mimeType?: string) => {
    const ai = getAI();
    const parts: any[] = [];
    if (imageBase64 && mimeType) {
        parts.push({ inlineData: { mimeType, data: imageBase64 } });
        parts.push({ text: "Dựa vào hình ảnh này và ý tưởng sau: " });
    }
    parts.push({ text: `Hãy tạo ra ${count} prompt nghệ thuật chi tiết và sáng tạo dựa trên ý tưởng: "${seed}". Trả về định dạng JSON array string.` });

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: { parts },
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
            }
        }
    });

    try {
        const text = response.text || "[]";
        return JSON.parse(text) as string[];
    } catch (e) {
        return Array(count).fill(seed);
    }
};

export const generateBatchVariation = async (
    prompt: string, 
    ratio: string, 
    model: string, 
    type: 'VARIATION' | 'MOCKUP', 
    refImage?: string,
    refMime?: string,
    targetImage?: string, // For mockup
    targetMime?: string, // For mockup
    mockupType?: string,
    faceImage?: string,
    faceMime?: string,
    signal?: AbortSignal
) => {
    const ai = getAI();
    const parts: any[] = [];

    if (type === 'MOCKUP' && refImage && targetImage) {
        parts.push({ inlineData: { mimeType: refMime || 'image/png', data: refImage } });
        parts.push({ text: "Put this design..." });
        parts.push({ inlineData: { mimeType: targetMime || 'image/png', data: targetImage } });
        parts.push({ text: `...onto this object. ${mockupType === 'SCREENSHOT' ? 'Replace the screen content.' : 'Replace the icon/logo.'} ${prompt}` });
    } else {
        if (refImage) {
             parts.push({ inlineData: { mimeType: refMime || 'image/png', data: refImage } });
             parts.push({ text: "Use this image as a strong reference for composition." });
        }
        if (faceImage) {
            parts.push({ inlineData: { mimeType: faceMime || 'image/png', data: faceImage } });
            parts.push({ text: "Use this face for the character." });
        }
        parts.push({ text: prompt });
    }

    const response = await ai.models.generateContent({
        model: model, // 'gemini-3-pro-image-preview' typically
        contents: { parts },
        config: {
            imageConfig: {
                aspectRatio: ratio as any,
                imageSize: "1K"
            }
        }
    });

    // Check signal manually since SDK might not support abort directly on generateContent in all versions
    if (signal?.aborted) throw new Error("Aborted");

    // Extract image
    let imageBase64 = "";
    if (response.candidates && response.candidates[0].content && response.candidates[0].content.parts) {
        for (const part of response.candidates[0].content.parts) {
            if (part.inlineData) {
                imageBase64 = part.inlineData.data;
                break;
            }
        }
    }
    
    if (!imageBase64) throw new Error("No image generated");
    return imageBase64;
};

export const generateVideoPrompts = async (idea: string, count: number) => {
    const ai = getAI();
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `Create ${count} short, cinematic video prompts (max 15 words each) based on this idea: "${idea}". Return JSON string array.`,
        config: {
            responseMimeType: 'application/json',
             responseSchema: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
            }
        }
    });
    try { return JSON.parse(response.text || "[]"); } catch { return [idea]; }
};

export const generateVeoVideo = async (prompt: string, imageBase64: string, mimeType: string, veoToken?: string, signal?: AbortSignal) => {
    // Veo implementation requires specific handling as per GenAI SDK guidelines for Veo
    // Assuming standard SDK usage here for Veo-3.1-fast
    const ai = getAI();
    
    let operation = await ai.models.generateVideos({
        model: 'veo-3.1-fast-generate-preview',
        prompt: prompt,
        image: {
            imageBytes: imageBase64,
            mimeType: mimeType
        },
        config: {
            numberOfVideos: 1,
            resolution: '720p',
            aspectRatio: '9:16'
        }
    });
    
    // Polling
    while (!operation.done) {
        if (signal?.aborted) throw new Error("Aborted");
        await new Promise(resolve => setTimeout(resolve, 5000));
        operation = await ai.operations.getVideosOperation({ operation: operation });
    }

    if (signal?.aborted) throw new Error("Aborted");

    const videoUri = operation.response?.generatedVideos?.[0]?.video?.uri;
    if (!videoUri) throw new Error("No video generated");

    // Fetch the video content
    const apiKey = getGlobalApiKey();
    const response = await fetch(`${videoUri}&key=${apiKey}`);
    if (!response.ok) throw new Error("Failed to download video");
    
    const blob = await response.blob();
    return URL.createObjectURL(blob);
};