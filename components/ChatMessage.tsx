import React from 'react';
import { Message, Sender } from '../types';
import { Bot, User, AlertCircle, Link } from 'lucide-react';

interface ChatMessageProps {
    message: Message;
}

export const ChatMessage: React.FC<ChatMessageProps> = ({ message }) => {
    const isAI = message.sender === Sender.AI;

    return (
        <div className={`flex w-full mb-6 ${isAI ? 'justify-start' : 'justify-end'}`}>
            <div className={`flex max-w-[85%] md:max-w-[75%] gap-3 ${isAI ? 'flex-row' : 'flex-row-reverse'}`}>
                {/* Avatar */}
                <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                    isAI ? 'bg-indigo-600' : 'bg-slate-700'
                }`}>
                    {isAI ? <Bot size={16} className="text-white"/> : <User size={16} className="text-slate-300"/>}
                </div>

                {/* Bubble */}
                <div className={`flex flex-col gap-2 ${isAI ? 'items-start' : 'items-end'}`}>
                    <div className={`px-4 py-3 rounded-2xl text-sm leading-relaxed shadow-sm ${
                        isAI 
                        ? 'bg-slate-800 text-slate-200 rounded-tl-none border border-white/5' 
                        : 'bg-purple-600 text-white rounded-tr-none shadow-purple-900/20'
                    } ${message.isError ? 'bg-red-900/50 border-red-500/50 text-red-200' : ''}`}>
                         {message.imageUrl && (
                             <img src={message.imageUrl} alt="Attached" className="max-w-full h-auto rounded-lg mb-2 border border-white/10" />
                         )}
                         <div className="whitespace-pre-wrap">{message.text}</div>
                    </div>

                    {/* Grounding Sources */}
                    {message.groundingChunks && message.groundingChunks.length > 0 && (
                        <div className="bg-slate-900/50 border border-white/5 p-2 rounded-lg text-xs max-w-full">
                            <span className="text-slate-500 block mb-1 font-semibold">Sources:</span>
                            <div className="flex flex-wrap gap-2">
                                {message.groundingChunks.map((chunk, i) => (
                                    chunk.web?.uri ? (
                                        <a key={i} href={chunk.web.uri} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-purple-400 hover:text-purple-300 bg-purple-900/20 px-2 py-1 rounded truncate max-w-[200px]">
                                            <Link size={10}/> {chunk.web.title || chunk.web.uri}
                                        </a>
                                    ) : null
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};