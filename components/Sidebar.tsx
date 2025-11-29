import React from 'react';
import { AppMode } from '../types';
import { LayoutGrid, MessageSquare, Search, BrainCircuit, Wand2 } from 'lucide-react';

interface SidebarProps {
    currentMode: AppMode;
    setMode: (mode: AppMode) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ currentMode, setMode }) => {
    const navItems = [
        { id: AppMode.BATCH_STUDIO, icon: LayoutGrid, label: 'Batch Studio' },
        { id: AppMode.CHAT_BOT, icon: MessageSquare, label: 'Chat Bot' },
        { id: AppMode.SEARCH_GROUNDING, icon: Search, label: 'Search' },
        { id: AppMode.IMAGE_EDIT, icon: Wand2, label: 'Image Edit' }, // New Feature
        { id: AppMode.THINKING, icon: BrainCircuit, label: 'Thinking Mode' }, // New Feature
    ];

    return (
        <aside className="w-16 md:w-20 lg:w-64 bg-slate-950 border-r border-white/5 flex flex-col items-center lg:items-stretch py-6 gap-2 z-50">
            <div className="mb-8 px-2 lg:px-6 flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-purple-900/50">
                    <span className="font-bold text-white text-lg">M</span>
                </div>
                <span className="hidden lg:block font-bold text-lg tracking-tight bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">Media Studio</span>
            </div>

            <nav className="flex-1 flex flex-col gap-2 w-full px-2 lg:px-4">
                {navItems.map(item => (
                    <button
                        key={item.id}
                        onClick={() => setMode(item.id)}
                        className={`group flex items-center gap-3 p-3 rounded-xl transition-all duration-300 ${
                            currentMode === item.id 
                            ? 'bg-purple-600 text-white shadow-lg shadow-purple-900/30' 
                            : 'text-slate-400 hover:bg-white/5 hover:text-white'
                        }`}
                        title={item.label}
                    >
                        <item.icon size={22} className={currentMode === item.id ? 'animate-pulse' : ''} />
                        <span className="hidden lg:block font-medium text-sm">{item.label}</span>
                        
                        {/* Tooltip for small screens */}
                        <div className="lg:hidden absolute left-16 bg-slate-800 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50 border border-white/10">
                            {item.label}
                        </div>
                    </button>
                ))}
            </nav>

            <div className="px-4 py-4 text-center lg:text-left">
                <span className="text-[10px] text-slate-600 hidden lg:block">Powered by Google Gemini</span>
            </div>
        </aside>
    );
};