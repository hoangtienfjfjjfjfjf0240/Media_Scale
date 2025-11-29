export enum AppMode {
    BATCH_STUDIO = 'BATCH_STUDIO',
    CHAT_BOT = 'CHAT_BOT',
    SEARCH_GROUNDING = 'SEARCH_GROUNDING',
    THINKING = 'THINKING',
    IMAGE_EDIT = 'IMAGE_EDIT'
}

export enum Sender {
    USER = 'USER',
    AI = 'AI'
}

export type AspectRatio = '1:1' | '16:9' | '9:16' | '4:3' | '3:4';
export type BatchModel = 'gemini-3-pro-image-preview' | 'gemini-2.5-flash-image';
export type BatchSubMode = 'VARIATION' | 'MOCKUP' | 'VIDEO' | 'HISTORY';
export type MockupType = 'SCREENSHOT' | 'ICON';

export interface Message {
    id: string;
    sender: Sender;
    text: string;
    imageUrl?: string;
    groundingChunks?: any[];
    isError?: boolean;
    timestamp: number;
}

export interface BatchItem {
    id: string;
    prompt: string;
    status: 'pending' | 'generating' | 'completed' | 'error';
    imageUrl?: string;
    error?: string;
}

export interface VideoBatchItem {
    id: string;
    sourceImageId: string;
    sourceImageUrl: string;
    status: 'pending' | 'generating' | 'completed' | 'error';
    prompt: string;
    videoUrl?: string;
    error?: string;
}

export interface HistoryItem {
    id: string;
    type: string;
    file_url: string;
    created_at: string;
    prompt: string;
}

export interface UploadHistoryPayload {
    type: 'VARIATION' | 'MOCKUP' | 'VIDEO';
    base64OrUrl: string; // Base64 (image) or Blob URL (video)
    prompt: string;
    model: string;
    ratio: string;
    mimeType: string;
}