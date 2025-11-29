import React, { useState } from 'react';
import { supabase, isSupabaseConfigured } from '../services/supabaseClient';
import { Bot, Lock, Loader2, Eye, EyeOff, AlertCircle, ArrowRight } from 'lucide-react';

interface LoginScreenProps {
    onGuestLogin?: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onGuestLogin }) => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [showPassword, setShowPassword] = useState(false);
    const [rememberMe, setRememberMe] = useState(false);

    const handleGoogleLogin = async () => {
        if (!isSupabaseConfigured) {
            setErrorMsg("Chưa cấu hình Supabase ENV.");
            return;
        }
        setIsLoading(true);
        try {
            const { error } = await supabase.auth.signInWithOAuth({
                provider: 'google',
                options: {
                    redirectTo: window.location.origin,
                    queryParams: { access_type: 'offline', prompt: 'consent' },
                }
            });
            if (error) throw error;
        } catch (err: any) {
            setErrorMsg(err.message || "Lỗi đăng nhập Google");
            setIsLoading(false);
        }
    };

    const handleEmailLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!isSupabaseConfigured) {
             setErrorMsg("Chưa cấu hình Supabase ENV.");
             return;
        }
        setIsLoading(true);
        setErrorMsg(null);
        try {
            const { error } = await supabase.auth.signInWithPassword({
                email,
                password
            });
            if (error) throw error;
        } catch (err: any) {
            setErrorMsg(err.message || "Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.");
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#020617] flex items-center justify-center p-4 font-sans text-slate-200 relative overflow-hidden">
             {/* Background Effects */}
            <div className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] bg-purple-900/20 rounded-full blur-[100px] pointer-events-none"></div>
            <div className="absolute bottom-[-20%] right-[-10%] w-[500px] h-[500px] bg-blue-900/10 rounded-full blur-[100px] pointer-events-none"></div>

            <div className="w-full max-w-[440px] bg-slate-900/60 border border-slate-800/60 backdrop-blur-xl rounded-2xl shadow-2xl p-8 relative z-10">
                {/* Logo Section */}
                <div className="flex flex-col items-center mb-8">
                    <div className="w-16 h-16 bg-gradient-to-tr from-blue-600 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-900/30 mb-4">
                         <Bot size={32} className="text-white" />
                    </div>
                    <h1 className="text-2xl font-bold text-white mb-1">Media Studio</h1>
                    <p className="text-sm text-slate-400">Creative AI Suite for Professionals</p>
                </div>

                {/* Header Text */}
                <div className="text-center mb-6">
                    <h2 className="text-xl font-bold text-white">Đăng Nhập</h2>
                    <p className="text-sm text-slate-500">Nhập thông tin để truy cập hệ thống</p>
                </div>

                {errorMsg && (
                    <div className="mb-6 p-3 bg-red-500/10 border border-red-500/20 rounded-lg flex items-center gap-2 text-red-400 text-sm">
                        <AlertCircle size={16} /> {errorMsg}
                    </div>
                )}

                {/* Form */}
                <form onSubmit={handleEmailLogin} className="space-y-5">
                    {/* Email */}
                    <div className="space-y-1.5">
                        <label className="text-sm font-medium text-slate-300">Email hoặc Số điện thoại</label>
                        <input 
                            type="text" 
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full px-4 py-2.5 bg-slate-950 border border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-transparent outline-none text-white placeholder-slate-600 transition-all"
                            placeholder="name@example.com"
                            required
                        />
                    </div>

                    {/* Password */}
                    <div className="space-y-1.5">
                        <label className="text-sm font-medium text-slate-300">Mật khẩu</label>
                        <div className="relative">
                            <input 
                                type={showPassword ? "text" : "password"}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full px-4 py-2.5 bg-slate-950 border border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-transparent outline-none text-white placeholder-slate-600 transition-all pr-10"
                                placeholder="••••••"
                                required
                            />
                            <button 
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-3 top-2.5 text-slate-500 hover:text-slate-300"
                            >
                                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                        </div>
                    </div>

                    {/* Remember & Forgot */}
                    <div className="flex items-center justify-between text-sm">
                        <label className="flex items-center gap-2 cursor-pointer text-slate-400 hover:text-slate-300">
                             <input 
                                type="checkbox" 
                                checked={rememberMe}
                                onChange={(e) => setRememberMe(e.target.checked)}
                                className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-blue-600 focus:ring-blue-600/50 accent-blue-600"
                            />
                             <span>Ghi nhớ đăng nhập</span>
                        </label>
                        <button type="button" className="text-blue-500 hover:text-blue-400 font-medium">
                            Quên mật khẩu?
                        </button>
                    </div>

                    {/* Submit Button */}
                    <button 
                        type="submit" 
                        disabled={isLoading}
                        className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-semibold shadow-lg shadow-blue-900/20 transition-all flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
                    >
                        {isLoading ? <Loader2 size={18} className="animate-spin" /> : <Lock size={18} />}
                        Đăng Nhập
                    </button>
                </form>

                {/* Divider */}
                <div className="relative my-6">
                    <div className="absolute inset-0 flex items-center">
                        <div className="w-full border-t border-slate-800"></div>
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                        <span className="bg-slate-900 px-2 text-slate-500">HOẶC</span>
                    </div>
                </div>

                {/* Google Login */}
                <button 
                    type="button"
                    onClick={handleGoogleLogin}
                    disabled={isLoading}
                    className="w-full py-2.5 bg-white hover:bg-slate-100 text-slate-900 rounded-lg font-medium shadow transition-all flex items-center justify-center gap-2 mb-6 disabled:opacity-70 disabled:cursor-not-allowed"
                >
                     {/* Google Icon SVG */}
                     <svg className="w-5 h-5" viewBox="0 0 24 24">
                        <path
                            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                            fill="#4285F4"
                        />
                        <path
                            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                            fill="#34A853"
                        />
                        <path
                            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.26.81-.58z"
                            fill="#FBBC05"
                        />
                        <path
                            d="M12 4.66c1.61 0 3.06.56 4.21 1.64l3.16-3.16C17.45 1.14 14.97 0 12 0 7.7 0 3.99 2.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                            fill="#EA4335"
                        />
                    </svg>
                    Đăng nhập với Google
                </button>

                {/* Footer */}
                <div className="text-center text-sm text-slate-400">
                    Chưa có tài khoản?{" "}
                    <button type="button" className="text-blue-500 font-medium hover:text-blue-400 hover:underline">
                        Đăng ký ngay
                    </button>
                </div>

                {/* Guest Mode Link (Clean & Professional) */}
                {onGuestLogin && (
                    <div className="mt-6 pt-4 border-t border-slate-800 text-center">
                        <button 
                            onClick={onGuestLogin}
                            className="text-xs text-slate-600 hover:text-slate-400 flex items-center justify-center gap-1 mx-auto transition-colors"
                        >
                            Chế độ Khách (Dev Mode) <ArrowRight size={10}/>
                        </button>
                    </div>
                )}
            </div>
            
            {/* FAB Button (Decorative) */}
            <div className="absolute bottom-6 right-6">
                <button className="w-12 h-12 bg-gradient-to-tr from-purple-600 to-pink-600 rounded-full flex items-center justify-center shadow-lg shadow-purple-900/40 hover:scale-110 transition-transform">
                     <div className="w-6 h-6 rounded-full border-2 border-white flex items-center justify-center">
                        <div className="w-2 h-2 bg-white rounded-full"></div>
                     </div>
                </button>
            </div>
        </div>
    );
};