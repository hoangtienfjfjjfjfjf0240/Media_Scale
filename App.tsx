import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Sidebar } from './components/Sidebar';
import { ChatMessage } from './components/ChatMessage';
import { LoginScreen } from './components/LoginScreen';
import { AppMode, Message, Sender, AspectRatio, BatchItem, BatchModel, BatchSubMode, HistoryItem, MockupType, VideoBatchItem } from './types';
import { editImage, searchGrounding, thinkingChat, generatePromptSuggestions, generateBatchVariation, createChatSession, setGlobalApiKey, generateVeoVideo, generateVideoPrompts } from './services/geminiService';
import { supabase, isSupabaseConfigured } from './services/supabaseClient';
import { signOut } from './services/authService';
import { uploadAndSaveHistory, fetchUserHistory } from './services/historyService';
import { Send, Paperclip, ImagePlus, Loader2, Sparkles, Download, Upload, Layers, X, Zap, LayoutTemplate, Users, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, History, AppWindow, Stamp, Bot, PlayCircle, StopCircle, UserSquare2, BrainCircuit, Wand2, Settings, Clapperboard, Video, CheckCircle2, Film, RotateCcw, LogOut, AlertCircle, Info } from 'lucide-react';
import type { Chat } from "@google/genai";
import type { User, Session } from '@supabase/supabase-js';

export default function App() {
  // --- AUTH STATE ---
  const [user, setUser] = useState<User | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);

  // --- APP STATE ---
  const [mode, setMode] = useState<AppMode>(AppMode.BATCH_STUDIO);
  
  // --- SETTINGS STATE ---
  const [showSettings, setShowSettings] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [veoToken, setVeoToken] = useState('');
  
  // --- CHAT MODE STATE ---
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [chatFile, setChatFile] = useState<File | null>(null); 
  const [chatPreviewUrl, setChatPreviewUrl] = useState<string | null>(null);
  const chatSessionRef = useRef<Chat | null>(null);
  
  // --- BATCH STUDIO STATE ---
  const [batchSettings, setBatchSettings] = useState({
    ratio: '9:16' as AspectRatio,
    count: 4,
    model: 'gemini-3-pro-image-preview' as BatchModel,
    subMode: 'VARIATION' as BatchSubMode,
    mockupType: 'SCREENSHOT' as MockupType
  });

  const [variationFile, setVariationFile] = useState<File | null>(null);
  const [variationPreview, setVariationPreview] = useState<string | null>(null);
  const [faceFile, setFaceFile] = useState<File | null>(null);
  const [facePreview, setFacePreview] = useState<string | null>(null);

  const [variationPrompt, setVariationPrompt] = useState('');
  const [generatedPrompts, setGeneratedPrompts] = useState<BatchItem[]>([]); 
  const [isSuggesting, setIsSuggesting] = useState(false);
  
  // Batch Selection for Video
  const [selectedImageIds, setSelectedImageIds] = useState<Set<string>>(new Set());
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [batchMotionIdea, setBatchMotionIdea] = useState('');
  const [videoQueue, setVideoQueue] = useState<VideoBatchItem[]>([]);
  const [isProcessingVideos, setIsProcessingVideos] = useState(false);

  // Mockup State
  const [mockupSourceFile, setMockupSourceFile] = useState<File | null>(null);
  const [mockupSourcePreview, setMockupSourcePreview] = useState<string | null>(null);
  const [mockupTargetFile, setMockupTargetFile] = useState<File | null>(null);
  const [mockupTargetPreview, setMockupTargetPreview] = useState<string | null>(null);
  const [mockupPrompt, setMockupPrompt] = useState('');
  const [mockupResult, setMockupResult] = useState<BatchItem | null>(null); 

  // Single Video State
  const [videoInputFile, setVideoInputFile] = useState<File | null>(null);
  const [videoInputPreview, setVideoInputPreview] = useState<string | null>(null);
  const [videoPrompt, setVideoPrompt] = useState('');
  const [videoResultUrl, setVideoResultUrl] = useState<string | null>(null);
  const [videoStatus, setVideoStatus] = useState<'idle' | 'generating' | 'completed' | 'error'>('idle');

  // --- HISTORY STATE ---
  const [historyItems, setHistoryItems] = useState<HistoryItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // --- VIEWER STATE ---
  const [viewingImage, setViewingImage] = useState<{url: string, id?: string} | null>(null);
  const [zoomLevel, setZoomLevel] = useState(1);

  // --- CANCELLATION STATE ---
  const abortControllerRef = useRef<AbortController | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null); 
  const faceInputRef = useRef<HTMLInputElement>(null);
  const mockupSourceInputRef = useRef<HTMLInputElement>(null);
  const mockupTargetInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  // --- AUTH INITIALIZATION ---
  useEffect(() => {
    const initAuth = async () => {
        if (!isSupabaseConfigured) {
            setLoadingSession(false);
            return;
        }

        try {
            // 1. Get initial session
            const { data: { session } } = await supabase.auth.getSession();
            if (session?.user) {
                setUser(session.user);
            }

            // 2. Listen for auth changes
            const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
                setUser(session?.user ?? null);
                // Refresh history if user changes
                if (session?.user) {
                   // Optional: Preload history
                }
            });
            
            setLoadingSession(false);
            return () => subscription.unsubscribe();
        } catch (e) {
            console.error("Auth init error:", e);
            setLoadingSession(false);
        }
    };

    initAuth();
  }, []);

  // Load API Keys
  useEffect(() => {
    const storedKey = localStorage.getItem('gemini_api_key');
    const storedVeoToken = localStorage.getItem('veo_token');
    if (storedKey) {
        setApiKey(storedKey);
        setGlobalApiKey(storedKey);
    }
    if (storedVeoToken) {
        setVeoToken(storedVeoToken);
    }
  }, []);

  // Load History when in History Mode or User Changes
  useEffect(() => {
    if (batchSettings.subMode === 'HISTORY' && user) {
      setLoadingHistory(true);
      fetchUserHistory(user.id).then(data => {
        setHistoryItems(data);
        setLoadingHistory(false);
      });
    }
  }, [batchSettings.subMode, user]);

  useEffect(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSaveApiKey = () => {
    localStorage.setItem('gemini_api_key', apiKey);
    localStorage.setItem('veo_token', veoToken);
    setGlobalApiKey(apiKey);
    setShowSettings(false);
  };

  const handleReloadUI = () => {
    window.location.reload();
  };

  const handleLogout = async () => {
      await signOut();
      setUser(null);
  };
  
  const handleGuestLogin = () => {
      // Create a dummy user object for guest mode
      const guestUser: User = {
          id: 'guest_user',
          app_metadata: {},
          user_metadata: {
              full_name: 'Khách (Dev Mode)',
              avatar_url: ''
          },
          aud: 'authenticated',
          created_at: new Date().toISOString(),
          role: 'authenticated',
          email: 'guest@example.com'
      } as any;
      setUser(guestUser);
  };

  // Ensure generatedPrompts columns are always visible
  useEffect(() => {
    setGeneratedPrompts(prev => {
        if (prev.length === batchSettings.count) return prev;
        const next = [...prev];
        while (next.length < batchSettings.count) {
            next.push({ id: Math.random().toString(36).substring(7), prompt: '', status: 'pending' });
        }
        if (next.length > batchSettings.count) next.length = batchSettings.count;
        return next;
    });
  }, [batchSettings.count]);

  // Helpers
  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve((reader.result as string).split(',')[1]);
      reader.onerror = reject;
    });
  };

  const urlToBase64 = async (url: string): Promise<string> => {
      const response = await fetch(url);
      const blob = await response.blob();
      return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.readAsDataURL(blob);
          reader.onload = () => resolve((reader.result as string).split(',')[1]);
          reader.onerror = reject;
      });
  };

  // --- Upload Handlers ---
  const handleDrop = useCallback((e: React.DragEvent, target: string) => {
      e.preventDefault(); e.stopPropagation();
      if (e.dataTransfer.files[0]) processFile(e.dataTransfer.files[0], target);
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>, target: string) => {
    if (e.target.files?.[0]) processFile(e.target.files[0], target);
  };

  const processFile = (file: File, target: string) => {
      const reader = new FileReader();
      reader.onloadend = () => {
          const res = reader.result as string;
          if (target === 'variation') { setVariationFile(file); setVariationPreview(res); }
          if (target === 'face') { setFaceFile(file); setFacePreview(res); }
          if (target === 'mockup-source') { setMockupSourceFile(file); setMockupSourcePreview(res); }
          if (target === 'mockup-target') { setMockupTargetFile(file); setMockupTargetPreview(res); }
          if (target === 'video-input') { setVideoInputFile(file); setVideoInputPreview(res); }
          if (target === 'chat') { setChatFile(file); setChatPreviewUrl(res); }
      };
      reader.readAsDataURL(file);
  };

  // --- BATCH RUNNER ---
  const handleRunBatch = async () => {
    if (abortControllerRef.current) abortControllerRef.current.abort();
    abortControllerRef.current = new AbortController();
    const signal = abortControllerRef.current.signal;

    // --- MOCKUP FLOW ---
    if (batchSettings.subMode === 'MOCKUP') {
        if (!mockupSourceFile || !mockupTargetFile) { alert("Thiếu file nguồn"); return; }
        const mockId = Math.random().toString(36).substring(7);
        setMockupResult({ id: mockId, prompt: mockupPrompt || "Đang ghép...", status: 'generating' });
        
        try {
            const sourceB64 = await fileToBase64(mockupSourceFile);
            const targetB64 = await fileToBase64(mockupTargetFile);
            const res = await generateBatchVariation(mockupPrompt, batchSettings.ratio, batchSettings.model, 'MOCKUP', sourceB64, mockupSourceFile.type, targetB64, mockupTargetFile.type, batchSettings.mockupType, undefined, undefined, signal);
            
            if (!signal.aborted) {
                const fullDataUrl = `data:image/png;base64,${res}`;
                setMockupResult({ id: mockId, prompt: "Hoàn thành", status: 'completed', imageUrl: fullDataUrl });
                // Save History
                if (user) {
                    await uploadAndSaveHistory(user.id, {
                        type: 'MOCKUP',
                        base64OrUrl: fullDataUrl,
                        prompt: `Mockup (${batchSettings.mockupType})`,
                        model: batchSettings.model,
                        ratio: batchSettings.ratio,
                        mimeType: 'image/png'
                    });
                }
            }
        } catch (err: any) {
             setMockupResult({ id: mockId, prompt: signal.aborted ? "Đã hủy" : "Lỗi", status: 'error' });
        }
        return;
    }

    // --- VIDEO FLOW ---
    if (batchSettings.subMode === 'VIDEO') {
        if (!videoInputPreview) { alert("Vui lòng tải ảnh lên."); return; }
        setVideoStatus('generating');
        try {
            const b64 = videoInputFile ? await fileToBase64(videoInputFile) : (videoInputPreview.startsWith('data:') ? videoInputPreview.split(',')[1] : await urlToBase64(videoInputPreview));
            const videoUrl = await generateVeoVideo(videoPrompt, b64, 'image/png', veoToken, signal);
            
            if (!signal.aborted && videoUrl) {
                setVideoResultUrl(videoUrl);
                setVideoStatus('completed');
                // Save History
                if (user) {
                    await uploadAndSaveHistory(user.id, {
                        type: 'VIDEO',
                        base64OrUrl: videoUrl,
                        prompt: videoPrompt,
                        model: 'veo',
                        ratio: '9:16',
                        mimeType: 'video/mp4'
                    });
                }
            }
        } catch (err) {
             setVideoStatus(signal.aborted ? 'idle' : 'error');
        }
        return;
    }

    // --- VARIATION FLOW ---
    if (generatedPrompts.length === 0) return;
    let refBase64 = variationFile ? await fileToBase64(variationFile) : undefined;
    let faceBase64 = faceFile ? await fileToBase64(faceFile) : undefined;

    setGeneratedPrompts(prev => prev.map(p => ({ ...p, status: 'generating' })));

    const promises = generatedPrompts.map(async (item) => {
        if (signal.aborted) return { id: item.id, status: 'error', prompt: 'Cancelled' };
        try {
            const imageBase64 = await generateBatchVariation(item.prompt, batchSettings.ratio, batchSettings.model, 'VARIATION', refBase64, variationFile?.type, undefined, undefined, undefined, faceBase64, faceFile?.type, signal);
            
            if (!signal.aborted) {
                const fullDataUrl = `data:image/png;base64,${imageBase64}`;
                // Save History
                if (user) {
                    uploadAndSaveHistory(user.id, {
                        type: 'VARIATION',
                        base64OrUrl: fullDataUrl,
                        prompt: item.prompt,
                        model: batchSettings.model,
                        ratio: batchSettings.ratio,
                        mimeType: 'image/png'
                    });
                }
                return { id: item.id, status: 'completed', imageUrl: fullDataUrl };
            }
            return { id: item.id, status: 'error', prompt: 'Cancelled' };
        } catch (err: any) {
            return { id: item.id, status: 'error', prompt: signal.aborted ? 'Cancelled' : (err.message || 'Error') };
        }
    });

    const results = await Promise.all(promises);
    if (!signal.aborted) {
        setGeneratedPrompts(prev => prev.map(item => {
            const res = results.find(r => r.id === item.id);
            return res ? { ...item, ...res } as BatchItem : item;
        }));
    }
  };

  // --- BATCH VIDEO ---
  const handleBatchVideoGeneration = async () => {
      if (selectedImageIds.size === 0) return;
      const imagesToProcess = generatedPrompts.filter(p => selectedImageIds.has(p.id) && p.imageUrl);
      setIsProcessingVideos(true);
      setBatchSettings(prev => ({ ...prev, subMode: 'VIDEO' }));
      
      const initialQueueItems: VideoBatchItem[] = imagesToProcess.map(img => ({
          id: img.id, sourceImageId: img.id, sourceImageUrl: img.imageUrl!, status: 'pending', prompt: 'Đang tạo prompt...'
      }));
      setVideoQueue(initialQueueItems);

      try {
          const prompts = await generateVideoPrompts(batchMotionIdea, imagesToProcess.length);
          setVideoQueue(prev => prev.map((item, idx) => ({ ...item, prompt: prompts[idx] || batchMotionIdea })));

          if (abortControllerRef.current) abortControllerRef.current.abort();
          abortControllerRef.current = new AbortController();
          const signal = abortControllerRef.current.signal;

          await Promise.all(imagesToProcess.map(async (img, idx) => {
              if (signal.aborted) return;
              const currentId = img.id;
              setVideoQueue(q => q.map(i => i.id === currentId ? { ...i, status: 'generating' } : i));
              try {
                  const b64 = await urlToBase64(img.imageUrl!);
                  const videoUrl = await generateVeoVideo(prompts[idx], b64, 'image/png', veoToken, signal);
                  if (!signal.aborted && videoUrl) {
                      setVideoQueue(q => q.map(i => i.id === currentId ? { ...i, status: 'completed', videoUrl } : i));
                      if (user) {
                          await uploadAndSaveHistory(user.id, {
                              type: 'VIDEO',
                              base64OrUrl: videoUrl,
                              prompt: prompts[idx],
                              model: 'veo',
                              ratio: '9:16',
                              mimeType: 'video/mp4'
                          });
                      }
                  }
              } catch (err: any) {
                  if (!signal.aborted) setVideoQueue(q => q.map(i => i.id === currentId ? { ...i, status: 'error', error: err.message } : i));
              }
          }));
      } catch (e) {
          console.error(e);
      } finally {
          setIsProcessingVideos(false);
          abortControllerRef.current = null;
      }
  };

  const handleSuggestPrompts = async () => {
      if (!variationPrompt.trim() && !variationFile) return;
      setIsSuggesting(true);
      try {
          const b64 = variationFile ? await fileToBase64(variationFile) : undefined;
          const suggestions = await generatePromptSuggestions(variationPrompt, batchSettings.count, b64, variationFile?.type);
          const newItems = suggestions.map((p, idx) => ({ id: Math.random().toString(), prompt: p, status: 'pending' as const }));
          while (newItems.length < batchSettings.count) newItems.push({ id: Math.random().toString(), prompt: variationPrompt, status: 'pending' });
          setGeneratedPrompts(newItems);
      } catch (e) { console.error(e); } finally { setIsSuggesting(false); }
  };

  const handleChatSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if ((!input.trim() && !chatFile) || isLoading) return;
    
    let msgPreviewUrl: string | undefined = undefined;
    if (chatFile) {
        msgPreviewUrl = await fileToBase64(chatFile).then(b64 => `data:${chatFile.type};base64,${b64}`);
    }

    const msg: Message = { id: Math.random().toString(), sender: Sender.USER, text: input, imageUrl: msgPreviewUrl, timestamp: Date.now() };
    setMessages(p => [...p, msg]);
    setIsLoading(true); setInput(''); setChatFile(null); setChatPreviewUrl(null);
    try {
        if (mode === AppMode.CHAT_BOT) {
            if (!chatSessionRef.current) chatSessionRef.current = createChatSession();
            const res = await chatSessionRef.current.sendMessage({ message: msg.text });
            setMessages(p => [...p, { id: Math.random().toString(), sender: Sender.AI, text: res.text, timestamp: Date.now() }]);
        }
        else if (mode === AppMode.IMAGE_EDIT && chatFile && msg.imageUrl) {
            const b64 = msg.imageUrl.split(',')[1];
            const mimeType = chatFile.type || 'image/png';
            const res = await editImage(b64, mimeType, msg.text);
            setMessages(p => [...p, { 
                id: Math.random().toString(), 
                sender: Sender.AI, 
                text: res.text, 
                imageUrl: res.imageBase64 ? `data:image/png;base64,${res.imageBase64}` : undefined,
                timestamp: Date.now() 
            }]);
        }
        else if (mode === AppMode.SEARCH_GROUNDING) {
             const res = await searchGrounding(msg.text);
             setMessages(p => [...p, { 
                 id: Math.random().toString(), 
                 sender: Sender.AI, 
                 text: res.text,
                 groundingChunks: res.groundingChunks,
                 timestamp: Date.now() 
             }]);
        }
        else if (mode === AppMode.THINKING) {
             const text = await thinkingChat(msg.text);
             setMessages(p => [...p, { id: Math.random().toString(), sender: Sender.AI, text: text, timestamp: Date.now() }]);
        }

    } catch(e: any) { setMessages(p => [...p, { id: 'err', sender: Sender.AI, text: "Lỗi: " + e.message, isError: true, timestamp: Date.now() }]); }
    finally { setIsLoading(false); }
  };

  // --- RENDERERS ---
  if (loadingSession) return <div className="h-screen bg-slate-950 flex items-center justify-center"><Loader2 className="animate-spin text-purple-500"/></div>;
  
  if (!user) {
      return <LoginScreen onGuestLogin={handleGuestLogin} />;
  }

  const renderChatInterface = () => (
    <div className="flex flex-col h-full relative">
        <div className="flex-1 overflow-y-auto p-4 md:p-6 scroll-smooth">
             {messages.length === 0 && (
                 <div className="flex flex-col items-center justify-center h-full text-slate-500 opacity-50">
                     <Bot size={64} className="mb-4 text-slate-600"/>
                     <p>Bắt đầu cuộc trò chuyện...</p>
                 </div>
             )}
             {messages.map(msg => (
                 <ChatMessage key={msg.id} message={msg} />
             ))}
             {isLoading && (
                 <div className="flex justify-start w-full mb-6">
                     <div className="flex items-center gap-2 bg-slate-900/50 border border-white/5 px-4 py-3 rounded-2xl rounded-tl-none">
                         <Loader2 className="animate-spin text-purple-500" size={16} />
                         <span className="text-slate-400 text-sm">
                            {mode === AppMode.THINKING ? "Đang suy nghĩ (có thể mất thời gian)..." : "Đang xử lý..."}
                         </span>
                     </div>
                 </div>
             )}
             <div ref={messagesEndRef} />
        </div>

        <div className="p-4 bg-slate-900/80 border-t border-white/5 backdrop-blur-md">
            {chatPreviewUrl && (
                <div className="mb-2 relative inline-block">
                    <img src={chatPreviewUrl} className="h-20 rounded-lg border border-white/10" />
                    <button onClick={() => { setChatFile(null); setChatPreviewUrl(null); }} className="absolute -top-2 -right-2 bg-slate-800 text-white rounded-full p-1 border border-white/20"><X size={12}/></button>
                </div>
            )}
            <form onSubmit={handleChatSubmit} className="relative flex gap-2 items-end">
                {mode === AppMode.IMAGE_EDIT && (
                    <>
                        <button type="button" onClick={() => fileInputRef.current?.click()} className="p-3 bg-slate-800 text-slate-400 rounded-xl hover:text-purple-400 hover:bg-slate-700 transition-colors">
                            <ImagePlus size={20} />
                        </button>
                        <input type="file" ref={fileInputRef} className="hidden" onChange={(e) => handleFileSelect(e, 'chat')} accept="image/*" />
                    </>
                )}
                
                <div className="flex-1 bg-slate-800 rounded-xl border border-white/5 focus-within:border-purple-500/50 transition-colors flex items-center">
                    <input 
                        type="text" 
                        value={input} 
                        onChange={e => setInput(e.target.value)} 
                        placeholder={mode === AppMode.IMAGE_EDIT ? "Nhập yêu cầu chỉnh sửa..." : "Nhập tin nhắn..."} 
                        className="w-full bg-transparent border-none focus:ring-0 text-slate-200 placeholder-slate-500 px-4 py-3"
                    />
                </div>
                
                <button type="submit" disabled={isLoading || (!input.trim() && !chatFile)} className="p-3 bg-purple-600 text-white rounded-xl hover:bg-purple-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-purple-900/20">
                    <Send size={20} />
                </button>
            </form>
        </div>
    </div>
  );

  const renderBatchStudio = () => {
    const isProcessing = 
        (batchSettings.subMode === 'VARIATION' && generatedPrompts.some(p => p.status === 'generating')) ||
        (batchSettings.subMode === 'MOCKUP' && mockupResult?.status === 'generating') ||
        (batchSettings.subMode === 'VIDEO' && videoStatus === 'generating') ||
        isProcessingVideos;

    return (
    <div className="flex flex-col h-full overflow-hidden relative">
        <div className="bg-slate-900/80 border-b border-white/5 flex justify-center backdrop-blur-sm">
            {[
                { id: 'VARIATION', icon: Layers, label: 'Biến thể' },
                { id: 'MOCKUP', icon: LayoutTemplate, label: 'Mockup' },
                { id: 'VIDEO', icon: Video, label: 'Video (Veo)' },
                { id: 'HISTORY', icon: History, label: 'Lịch sử' }
            ].map(tab => (
                 <button 
                    key={tab.id}
                    onClick={() => setBatchSettings(s => ({...s, subMode: tab.id as BatchSubMode}))}
                    className={`px-6 py-3 text-sm font-medium border-b-2 transition-all relative ${
                        batchSettings.subMode === tab.id ? 'border-purple-500 text-purple-400 font-bold' : 'border-transparent text-slate-400 hover:text-slate-200'
                    }`}
                >
                    <tab.icon size={16} className="inline mr-2" /> {tab.label}
                </button>
            ))}
        </div>

        {batchSettings.subMode !== 'HISTORY' && (
            <div className="bg-slate-900/60 border-b border-white/5 backdrop-blur-xl z-20 p-4 shadow-xl">
                 {/* VARIATION INPUTS */}
                 {batchSettings.subMode === 'VARIATION' && (
                     <div className="space-y-4">
                        <div className="flex gap-4">
                            <div 
                                onClick={() => document.getElementById('var-upload')?.click()}
                                className="w-24 h-24 border border-dashed border-slate-600 rounded-lg flex items-center justify-center cursor-pointer hover:border-purple-500 hover:bg-white/5 overflow-hidden"
                            >
                                {variationPreview ? <img src={variationPreview} className="w-full h-full object-cover"/> : <div className="text-center"><ImagePlus size={20} className="mx-auto text-slate-500 mb-1"/><span className="text-[10px] text-slate-500">Kiểu mẫu</span></div>}
                                <input id="var-upload" type="file" className="hidden" onChange={(e) => handleFileSelect(e, 'variation')} accept="image/*" />
                            </div>
                            <div 
                                onClick={() => faceInputRef.current?.click()}
                                className="w-24 h-24 border border-dashed border-slate-600 rounded-lg flex items-center justify-center cursor-pointer hover:border-purple-500 hover:bg-white/5 overflow-hidden"
                            >
                                {facePreview ? <img src={facePreview} className="w-full h-full object-cover"/> : <div className="text-center"><UserSquare2 size={20} className="mx-auto text-slate-500 mb-1"/><span className="text-[10px] text-slate-500">Mặt (Tùy chọn)</span></div>}
                                <input ref={faceInputRef} type="file" className="hidden" onChange={(e) => handleFileSelect(e, 'face')} accept="image/*" />
                            </div>
                            <div className="flex-1 flex flex-col gap-2">
                                <textarea 
                                    value={variationPrompt} 
                                    onChange={e => setVariationPrompt(e.target.value)}
                                    placeholder="Mô tả biến thể... (ví dụ: 'mặc vest đỏ trong thành phố cyberpunk')" 
                                    className="w-full bg-slate-950 border border-slate-700 rounded-lg p-3 text-sm h-full resize-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all"
                                />
                            </div>
                        </div>
                        <div className="flex justify-between items-center">
                             <div className="flex gap-2">
                                 <button onClick={handleSuggestPrompts} disabled={isSuggesting} className="text-xs flex items-center gap-1 px-3 py-1.5 bg-indigo-900/30 text-indigo-300 border border-indigo-500/30 rounded-full hover:bg-indigo-900/50">
                                     {isSuggesting ? <Loader2 size={12} className="animate-spin"/> : <Sparkles size={12}/>} Gợi ý Prompt
                                 </button>
                                 <select 
                                    value={batchSettings.ratio} 
                                    onChange={e => setBatchSettings(s => ({...s, ratio: e.target.value as AspectRatio}))}
                                    className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs"
                                 >
                                     <option value="1:1">1:1 (Vuông)</option>
                                     <option value="16:9">16:9 (Ngang)</option>
                                     <option value="9:16">9:16 (Dọc)</option>
                                     <option value="4:3">4:3</option>
                                     <option value="3:4">3:4</option>
                                 </select>
                                  <select 
                                    value={batchSettings.count} 
                                    onChange={e => setBatchSettings(s => ({...s, count: Number(e.target.value)}))}
                                    className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs"
                                 >
                                     {Array.from({ length: 10 }, (_, i) => i + 1).map(num => (
                                         <option key={num} value={num}>{num} Ảnh</option>
                                     ))}
                                 </select>
                             </div>
                             <div className="flex gap-2">
                                {generatedPrompts.some(p => p.status === 'completed') && (
                                   <button onClick={() => setIsSelectionMode(!isSelectionMode)} className="px-3 py-2 border border-purple-500 text-purple-400 rounded-lg text-xs">{isSelectionMode ? 'Xong' : 'Chọn'}</button>
                                )}
                                <button onClick={handleRunBatch} disabled={isProcessing} className="px-6 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-lg font-bold text-sm shadow-lg hover:from-purple-500 disabled:opacity-50 disabled:cursor-not-allowed">
                                    {isProcessing ? 'Đang xử lý...' : 'Chạy Batch'}
                                </button>
                           </div>
                        </div>
                     </div>
                 )}

                 {/* MOCKUP INPUTS */}
                 {batchSettings.subMode === 'MOCKUP' && (
                      <div className="space-y-4">
                        <div className="flex gap-4">
                             <div 
                                onClick={() => mockupSourceInputRef.current?.click()}
                                className="w-32 h-32 border border-dashed border-slate-600 rounded-lg flex items-center justify-center cursor-pointer hover:border-purple-500 hover:bg-white/5 overflow-hidden"
                            >
                                {mockupSourcePreview ? <img src={mockupSourcePreview} className="w-full h-full object-cover"/> : <div className="text-center"><ImagePlus size={24} className="mx-auto text-slate-500 mb-2"/><span className="text-xs text-slate-500">Thiết kế</span></div>}
                                <input ref={mockupSourceInputRef} type="file" className="hidden" onChange={(e) => handleFileSelect(e, 'mockup-source')} accept="image/*" />
                            </div>
                            <div 
                                onClick={() => mockupTargetInputRef.current?.click()}
                                className="w-32 h-32 border border-dashed border-slate-600 rounded-lg flex items-center justify-center cursor-pointer hover:border-purple-500 hover:bg-white/5 overflow-hidden"
                            >
                                {mockupTargetPreview ? <img src={mockupTargetPreview} className="w-full h-full object-cover"/> : <div className="text-center"><LayoutTemplate size={24} className="mx-auto text-slate-500 mb-2"/><span className="text-xs text-slate-500">Thiết bị/Bối cảnh</span></div>}
                                <input ref={mockupTargetInputRef} type="file" className="hidden" onChange={(e) => handleFileSelect(e, 'mockup-target')} accept="image/*" />
                            </div>
                            <div className="flex-1">
                                <label className="text-xs text-slate-400 block mb-2">Loại Mockup</label>
                                <div className="flex gap-4 mb-4">
                                    <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
                                        <input type="radio" name="mocktype" checked={batchSettings.mockupType === 'SCREENSHOT'} onChange={() => setBatchSettings(s => ({...s, mockupType: 'SCREENSHOT'}))} /> Chèn Màn hình
                                    </label>
                                    <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
                                        <input type="radio" name="mocktype" checked={batchSettings.mockupType === 'ICON'} onChange={() => setBatchSettings(s => ({...s, mockupType: 'ICON'}))} /> Thay thế Icon
                                    </label>
                                </div>
                                <input 
                                    type="text"
                                    value={mockupPrompt}
                                    onChange={e => setMockupPrompt(e.target.value)}
                                    placeholder="Hướng dẫn cụ thể? (Tùy chọn)"
                                    className="w-full bg-slate-950 border border-slate-700 rounded p-3 text-sm"
                                />
                            </div>
                        </div>
                        <div className="flex justify-end">
                             <button onClick={handleRunBatch} disabled={isProcessing} className="px-6 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-lg font-bold text-sm shadow-lg disabled:opacity-50">
                                {isProcessing ? 'Đang xử lý...' : 'Ghép Mockup'}
                             </button>
                        </div>
                      </div>
                 )}

                 {/* VIDEO INPUTS */}
                 {batchSettings.subMode === 'VIDEO' && (
                     <div className="space-y-4">
                        <div className="flex gap-4">
                             <div 
                                onClick={() => videoInputRef.current?.click()}
                                className="w-32 h-48 border border-dashed border-slate-600 rounded-lg flex items-center justify-center cursor-pointer hover:border-purple-500 hover:bg-white/5 overflow-hidden shrink-0"
                            >
                                {videoInputPreview ? <img src={videoInputPreview} className="w-full h-full object-cover"/> : <div className="text-center"><ImagePlus size={24} className="mx-auto text-slate-500 mb-2"/><span className="text-xs text-slate-500">Ảnh nguồn</span></div>}
                                <input ref={videoInputRef} type="file" className="hidden" onChange={(e) => handleFileSelect(e, 'video-input')} accept="image/*" />
                            </div>
                            <div className="flex-1 flex flex-col gap-4">
                                <div>
                                    <label className="text-xs text-slate-400 block mb-1">Mô tả</label>
                                    <textarea 
                                        value={videoPrompt}
                                        onChange={e => setVideoPrompt(e.target.value)}
                                        placeholder="Mô tả chuyển động... (vd: 'Zoom chậm, ánh sáng điện ảnh')"
                                        className="w-full bg-slate-950 border border-slate-700 rounded-lg p-3 text-sm h-24 resize-none"
                                    />
                                </div>
                                <div className="flex justify-end items-center gap-4">
                                     <span className="text-xs text-slate-500 flex items-center gap-1"><Info size={12}/> Tạo video 720p, 5s</span>
                                     <button onClick={handleRunBatch} disabled={isProcessing} className="px-6 py-2 bg-gradient-to-r from-pink-600 to-purple-600 text-white rounded-lg font-bold text-sm shadow-lg disabled:opacity-50">
                                        {isProcessing ? 'Đang tạo Video...' : 'Tạo Video Veo'}
                                     </button>
                                </div>
                            </div>
                        </div>
                     </div>
                 )}
            </div>
        )}

        <div className="flex-1 flex flex-col overflow-hidden min-h-0 bg-transparent relative">
            {batchSettings.subMode === 'HISTORY' && (
                <div className="flex-1 overflow-y-auto p-6">
                    {loadingHistory ? <div className="text-center mt-10"><Loader2 className="animate-spin mx-auto text-purple-500"/></div> : (
                        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                            {historyItems.map(h => (
                                <div key={h.id} onClick={() => setViewingImage({url: h.file_url, id: h.id})} className="cursor-pointer border border-slate-800 rounded-xl overflow-hidden hover:border-purple-500/50 transition-colors aspect-square">
                                    {h.type === 'VIDEO' ? (
                                        <div className="relative w-full h-full">
                                            <video src={h.file_url} className="w-full h-full object-cover" muted />
                                            <div className="absolute inset-0 flex items-center justify-center bg-black/30"><PlayCircle className="text-white"/></div>
                                        </div>
                                    ) : (
                                        <img src={h.file_url} className="w-full h-full object-cover" />
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                    {historyItems.length === 0 && !loadingHistory && (
                        <div className="text-center mt-10 text-slate-500">
                            Chưa có lịch sử.
                        </div>
                    )}
                </div>
            )}
            
            {batchSettings.subMode === 'MOCKUP' && (
                 <div className="flex-1 flex items-center justify-center p-6 bg-slate-900/30">
                     {mockupResult ? (
                         <div className="max-w-2xl w-full border border-slate-700 rounded-xl overflow-hidden bg-slate-900 shadow-2xl">
                             {mockupResult.status === 'completed' && mockupResult.imageUrl ? (
                                 <img src={mockupResult.imageUrl} className="w-full h-auto" onClick={() => setViewingImage({url: mockupResult.imageUrl!})}/>
                             ) : (
                                 <div className="h-96 flex items-center justify-center flex-col gap-4">
                                     {mockupResult.status === 'generating' ? <Loader2 className="animate-spin text-purple-500" size={48}/> : <AlertCircle className="text-red-500" size={48}/>}
                                     <p className="text-slate-400">{mockupResult.status === 'generating' ? 'Đang ghép Mockup...' : 'Lỗi khi tạo mockup'}</p>
                                 </div>
                             )}
                         </div>
                     ) : (
                         <div className="text-center text-slate-500">
                             <LayoutTemplate size={64} className="mx-auto mb-4 opacity-50"/>
                             <p>Chọn thiết kế và thiết bị đích để tạo mockup.</p>
                         </div>
                     )}
                 </div>
            )}

            {batchSettings.subMode === 'VIDEO' && (
                <div className="flex-1 flex items-center justify-center p-6 bg-slate-900/30">
                    {videoStatus !== 'idle' ? (
                         <div className="max-w-md w-full border border-slate-700 rounded-xl overflow-hidden bg-slate-900 shadow-2xl">
                             {videoStatus === 'completed' && videoResultUrl ? (
                                 <video src={videoResultUrl} controls autoPlay className="w-full h-auto" onClick={() => setViewingImage({url: videoResultUrl!})}/>
                             ) : (
                                 <div className="h-64 flex items-center justify-center flex-col gap-4">
                                     {videoStatus === 'generating' ? <Loader2 className="animate-spin text-pink-500" size={48}/> : <AlertCircle className="text-red-500" size={48}/>}
                                     <p className="text-slate-400">{videoStatus === 'generating' ? 'Đang tạo Video (có thể mất một phút)...' : 'Lỗi khi tạo video'}</p>
                                 </div>
                             )}
                         </div>
                    ) : (
                        <div className="text-center text-slate-500">
                             <Video size={64} className="mx-auto mb-4 opacity-50"/>
                             <p>Tải ảnh lên và mô tả chuyển động để tạo video.</p>
                        </div>
                    )}
                     {/* Batch Video Queue Display */}
                     {videoQueue.length > 0 && (
                         <div className="absolute bottom-0 left-0 right-0 h-48 bg-slate-900 border-t border-slate-800 p-4 overflow-x-auto flex gap-4">
                             {videoQueue.map(v => (
                                 <div key={v.id} className="min-w-[150px] h-full bg-slate-950 rounded border border-slate-800 p-2 flex flex-col gap-2">
                                     <div className="flex-1 relative overflow-hidden rounded bg-black">
                                         {v.videoUrl ? (
                                             <video src={v.videoUrl} className="w-full h-full object-cover"/>
                                         ) : (
                                             <img src={v.sourceImageUrl} className="w-full h-full object-cover opacity-50"/>
                                         )}
                                         <div className="absolute inset-0 flex items-center justify-center">
                                             {v.status === 'generating' && <Loader2 className="animate-spin text-white"/>}
                                             {v.status === 'completed' && <PlayCircle className="text-white"/>}
                                             {v.status === 'error' && <AlertCircle className="text-red-500"/>}
                                         </div>
                                     </div>
                                     <p className="text-[10px] text-slate-500 truncate">{v.prompt}</p>
                                 </div>
                             ))}
                         </div>
                     )}
                </div>
            )}

            {/* VARIATION RESULTS */}
            {batchSettings.subMode === 'VARIATION' && (
                 <div className="flex-1 overflow-y-auto p-6 grid grid-cols-2 md:grid-cols-4 xl:grid-cols-5 gap-4 pb-48">
                    {/* Selection Overlay */}
                    {isSelectionMode && (
                        <div className="col-span-full sticky top-0 z-10 bg-slate-900/90 p-3 rounded-lg border border-purple-500/50 flex gap-4 items-center backdrop-blur-md shadow-lg">
                             <input type="text" value={batchMotionIdea} onChange={e => setBatchMotionIdea(e.target.value)} placeholder="Ý tưởng chuyển động cho video..." className="flex-1 bg-slate-950 border border-slate-700 rounded p-2 text-sm text-white"/>
                             <button onClick={handleBatchVideoGeneration} disabled={isProcessingVideos} className="px-4 py-2 bg-pink-600 hover:bg-pink-500 rounded text-white text-sm font-bold flex items-center gap-2">
                                 {isProcessingVideos ? <Loader2 size={16} className="animate-spin"/> : <Video size={16}/>} Tạo Video
                             </button>
                        </div>
                    )}
                    {generatedPrompts.map(item => (
                        <div key={item.id} onClick={() => { if(isSelectionMode && item.imageUrl) { const s = new Set(selectedImageIds); s.has(item.id) ? s.delete(item.id) : s.add(item.id); setSelectedImageIds(s); } else if(item.imageUrl) setViewingImage({url: item.imageUrl, id: item.id}) }} className={`aspect-square bg-slate-900 rounded-xl border relative overflow-hidden cursor-pointer group ${isSelectionMode && selectedImageIds.has(item.id) ? 'border-purple-500 ring-2 ring-purple-500' : 'border-slate-800 hover:border-slate-600'}`}>
                            {item.imageUrl ? <img src={item.imageUrl} className="w-full h-full object-cover" /> : <div className="flex items-center justify-center h-full text-xs text-slate-500 flex-col gap-2">
                                {item.status === 'generating' ? <Loader2 className="animate-spin"/> : <div className="w-8 h-8 rounded-full bg-slate-800"></div>}
                                {item.status}
                            </div>}
                            {isSelectionMode && item.imageUrl && <div className={`absolute top-2 right-2 w-6 h-6 rounded-full border flex items-center justify-center transition-colors ${selectedImageIds.has(item.id) ? 'bg-purple-600 border-purple-600' : 'bg-black/50 border-white text-transparent'}`}><CheckCircle2 size={14} className="text-white"/></div>}
                            
                            {/* Hover Actions when not in selection mode */}
                            {!isSelectionMode && item.imageUrl && (
                                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                                    <button onClick={(e) => { e.stopPropagation(); setViewingImage({url: item.imageUrl!, id: item.id}); }} className="p-2 bg-white/10 rounded-full hover:bg-white/20 text-white"><ZoomIn size={20}/></button>
                                </div>
                            )}
                        </div>
                    ))}
                 </div>
            )}
            
            {/* Prompt List at Bottom for Variation */}
            {batchSettings.subMode === 'VARIATION' && (
                 <div className="absolute bottom-0 left-0 right-0 h-40 bg-slate-900 border-t border-white/5 p-4 grid grid-cols-2 md:grid-cols-5 gap-3 overflow-y-auto backdrop-blur-md">
                     {generatedPrompts.map((p, i) => (
                         <div key={p.id} className="relative">
                            <textarea value={p.prompt} onChange={e => { const n = [...generatedPrompts]; n[i].prompt = e.target.value; setGeneratedPrompts(n); }} className="w-full h-full bg-slate-950/50 border border-slate-700 rounded p-2 text-[10px] resize-none text-slate-300 focus:border-purple-500 focus:outline-none"/>
                            <span className="absolute bottom-2 right-2 text-[10px] text-slate-600">#{i+1}</span>
                         </div>
                     ))}
                 </div>
            )}
        </div>
    </div>
  )};

  return (
    <div className="flex h-screen bg-transparent text-slate-100">
      <Sidebar currentMode={mode} setMode={setMode} />
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-slate-900/50 border-b border-white/5 flex items-center justify-between px-6 backdrop-blur-md">
          <div className="flex items-center gap-2">
               {user && (
                   <div className="flex items-center gap-2 px-3 py-1 bg-slate-800 rounded-full border border-white/5">
                       {user.user_metadata?.avatar_url ? (
                           <img src={user.user_metadata.avatar_url} className="w-6 h-6 rounded-full"/>
                       ) : (
                           <div className="w-6 h-6 rounded-full bg-purple-600 flex items-center justify-center text-xs">{user.email?.charAt(0).toUpperCase()}</div>
                       )}
                       <span className="text-xs font-medium text-slate-300">{user.user_metadata?.full_name || user.email}</span>
                   </div>
               )}
          </div>
          <div className="flex items-center gap-2">
              <button onClick={handleReloadUI} className="text-slate-400 hover:text-white" title="Tải lại"><RotateCcw size={20} /></button>
              <button onClick={() => setShowSettings(true)} className="text-slate-400 hover:text-white" title="Cài đặt"><Settings size={20} /></button>
              <button onClick={handleLogout} className="text-slate-400 hover:text-red-400" title="Đăng xuất"><LogOut size={20} /></button>
          </div>
        </header>
        <main className="flex-1 flex flex-col min-h-0 relative overflow-hidden">
          {mode === AppMode.BATCH_STUDIO ? renderBatchStudio() : renderChatInterface()}
        </main>
      </div>
      
      {/* Settings Modal */}
      {showSettings && (
         <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setShowSettings(false)}>
             <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md p-6" onClick={e => e.stopPropagation()}>
                 <h2 className="text-xl font-bold text-white mb-4">Cài đặt</h2>
                 <input type="password" value={apiKey} onChange={e => setApiKey(e.target.value)} placeholder="Khóa API Gemini" className="w-full bg-slate-950 border border-slate-800 rounded p-3 mb-4 text-white"/>
                 <input type="password" value={veoToken} onChange={e => setVeoToken(e.target.value)} placeholder="Token Veo (Tùy chọn)" className="w-full bg-slate-950 border border-slate-800 rounded p-3 mb-4 text-white"/>
                 <button onClick={handleSaveApiKey} className="w-full py-2 bg-purple-600 text-white rounded font-bold">Lưu</button>
             </div>
         </div>
      )}
      
      {/* ImageViewer */}
      {viewingImage && (
          <div className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center" onClick={() => setViewingImage(null)}>
              {viewingImage.url.endsWith('mp4') || viewingImage.url.startsWith('blob:') ? (
                  <video src={viewingImage.url} controls autoPlay className="max-w-full max-h-full" onClick={e => e.stopPropagation()} />
              ) : (
                  <img src={viewingImage.url} className="max-w-full max-h-full" onClick={e => e.stopPropagation()} />
              )}
              <button className="absolute top-5 right-5 text-white" onClick={() => setViewingImage(null)}><X size={32}/></button>
          </div>
      )}
    </div>
  );
}