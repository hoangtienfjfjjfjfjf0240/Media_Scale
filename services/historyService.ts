import { supabase, isSupabaseConfigured } from './supabaseClient';
import { UploadHistoryPayload, HistoryItem } from '../types';

const GUEST_HISTORY_KEY = 'media_studio_guest_history';
// Ensure these match your Supabase setup
const STORAGE_BUCKET = 'history'; 
const TABLE_NAME = 'history_items';

// Helper to convert DataURI to Blob
const decodeBase64 = async (data: string): Promise<Blob> => {
    if (data.startsWith('data:') || data.startsWith('blob:')) {
        const res = await fetch(data);
        return res.blob();
    }
    try {
        const byteCharacters = atob(data);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
            byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        return new Blob([byteArray], { type: 'image/png' });
    } catch (e) {
        throw new Error("Invalid data format for upload");
    }
};

export const uploadAndSaveHistory = async (userId: string, item: UploadHistoryPayload) => {
    // 1. GUEST MODE: Fallback to LocalStorage
    if (userId === 'guest_user' || !isSupabaseConfigured) {
        console.log("[History] Guest mode: Saving to LocalStorage.");
        const newItem: HistoryItem = {
            id: Math.random().toString(36).substring(7),
            type: item.type,
            file_url: item.base64OrUrl,
            created_at: new Date().toISOString(),
            prompt: item.prompt
        };
        try {
            const existingStr = localStorage.getItem(GUEST_HISTORY_KEY);
            const existing: HistoryItem[] = existingStr ? JSON.parse(existingStr) : [];
            const updated = [newItem, ...existing].slice(0, 20);
            localStorage.setItem(GUEST_HISTORY_KEY, JSON.stringify(updated));
        } catch (e) {
            console.warn("LocalStorage error:", e);
        }
        return;
    }

    // 2. REAL USER: Upload to Supabase Storage & Insert to Table
    try {
        const isVideo = item.mimeType.includes("video") || item.base64OrUrl.startsWith("blob:");
        const ext = isVideo ? "mp4" : "png";
        const fileName = `${userId}/${Date.now()}.${ext}`;
        
        // 2a. Upload File
        const blob = await decodeBase64(item.base64OrUrl);
        const { error: uploadError } = await supabase.storage
            .from(STORAGE_BUCKET)
            .upload(fileName, blob, {
                contentType: isVideo ? 'video/mp4' : item.mimeType,
                upsert: false
            });

        if (uploadError) throw uploadError;

        // 2b. Get Public URL
        const { data: { publicUrl } } = supabase.storage
            .from(STORAGE_BUCKET)
            .getPublicUrl(fileName);

        // 2c. Insert Record
        const { error: insertError } = await supabase
            .from(TABLE_NAME)
            .insert({
                user_id: userId,
                file_url: publicUrl,
                type: item.type,
                prompt: item.prompt,
                model: item.model,
                ratio: item.ratio,
            });

        if (insertError) throw insertError;
        
        console.log("[History] Saved successfully to Supabase.");

    } catch (error: any) {
        console.error("[History] Upload failed:", error.message || error);
        throw error;
    }
};

export const fetchUserHistory = async (userId: string): Promise<HistoryItem[]> => {
    // Guest fallback
    if (userId === 'guest_user' || !isSupabaseConfigured) {
        const existingStr = localStorage.getItem(GUEST_HISTORY_KEY);
        return existingStr ? JSON.parse(existingStr) : [];
    }

    // Fetch from Supabase
    try {
        const { data, error } = await supabase
            .from(TABLE_NAME)
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false });
            
        if (error) {
            console.error("[History] DB Fetch Error:", error.message);
            return [];
        }
        return data || [];
    } catch (e) {
        console.error("[History] Fetch exception:", e);
        return [];
    }
};