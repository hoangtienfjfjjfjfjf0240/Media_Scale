import { supabase, isSupabaseConfigured } from './supabaseClient';

export const signOut = async () => {
    if (isSupabaseConfigured) {
        try {
            await supabase.auth.signOut();
        } catch (error) {
            console.error("Sign out error", error);
        }
    } else {
        // Nếu là Guest mode hoặc không có supabase, chỉ cần reload hoặc clear local state ở App.tsx
        // Hàm này chủ yếu gọi API logout.
    }
};