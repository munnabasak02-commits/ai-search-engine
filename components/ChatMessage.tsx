
import React, { useState } from 'react';
// Fix: Import specific MessagePart types to enable correct type casting and resolve errors.
import { Message, Role, TextPart, ImagePart, GeneratedImagePart } from '../types';
import { SparklesIcon, UserIcon, ClipboardIcon, CheckIcon, HandThumbUpIcon, HandThumbDownIcon } from './Icons';

type ChatMessageProps = {
  message?: Message;
  isLoading?: boolean;
};

const ChatMessage: React.FC<ChatMessageProps> = ({ message, isLoading }) => {
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<'like' | 'dislike' | null>(null);

  if (isLoading) {
    return (
      <div className="flex items-start space-x-4 max-w-2xl mx-auto">
        <div className="p-2 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full">
          <SparklesIcon className="w-6 h-6 text-white" />
        </div>
        <div className="flex-1 pt-2">
          <div className="animate-pulse flex space-x-2">
            <div className="h-3 w-3 bg-gray-500 rounded-full"></div>
            <div className="h-3 w-3 bg-gray-500 rounded-full"></div>
            <div className="h-3 w-3 bg-gray-500 rounded-full"></div>
          </div>
        </div>
      </div>
    );
  }

  if (!message) return null;

  const isModel = message.role === Role.MODEL;
  // Fix: Cast the result of .find() to the correct type to allow accessing properties like .content.
  const textContent = (message.parts.find(p => p.type === 'text') as TextPart | undefined)?.content || '';
  // Fix: Cast the result of .find() to ensure imagePart has the correct union type for further checks.
  const imagePart = message.parts.find(p => p.type === 'image' || p.type === 'generated_image') as ImagePart | GeneratedImagePart | undefined;
  const groundingPart = message.parts.find(p => p.type === 'grounding');

  const handleCopy = () => {
    navigator.clipboard.writeText(textContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  
  const handleFeedback = (type: 'like' | 'dislike') => {
    setFeedback(type);
  }

  const renderContent = (content: string) => {
    const codeBlockRegex = /```(\w+)?\n([\s\S]*?)```/g;
    const parts = content.split(codeBlockRegex);

    return parts.map((part, index) => {
      if (index % 3 === 2) { // This is the code content
        const lang = parts[index - 1] || 'bash';
        return (
          <div key={index} className="bg-gray-800 rounded-md my-2">
            <div className="flex justify-between items-center px-4 py-1 bg-gray-900 rounded-t-md">
              <span className="text-gray-400 text-sm">{lang}</span>
            </div>
            <pre className="p-4 text-sm overflow-x-auto"><code className={`language-${lang}`}>{part.trim()}</code></pre>
          </div>
        );
      } else if (index % 3 === 0) { // This is regular text
        return part.split('\n').map((line, i) => <p key={i} className="mb-2 last:mb-0">{line}</p>);
      }
      return null;
    });
  };

  return (
    <div className={`flex items-start space-x-4 max-w-3xl ${isModel ? 'mx-auto' : 'mx-auto'}`}>
      <div className={`flex-shrink-0 p-2 rounded-full ${isModel ? 'bg-gradient-to-br from-blue-500 to-purple-600' : 'bg-gray-700'}`}>
        {isModel ? <SparklesIcon className="w-6 h-6 text-white" /> : <UserIcon className="w-6 h-6 text-gray-300" />}
      </div>
      <div className="flex-1">
        <div className="prose prose-invert prose-p:text-gray-200 prose-headings:text-white">
            {imagePart && (
                <img 
                    src={imagePart.type === 'image' ? imagePart.content : `data:${imagePart.mimeType};base64,${imagePart.content}`} 
                    alt="User upload" 
                    className="mt-2 rounded-lg max-w-sm" 
                />
            )}
            {textContent && renderContent(textContent)}
        </div>
        {groundingPart && 'sources' in groundingPart && groundingPart.sources.length > 0 && (
            <div className="mt-4">
                <h4 className="text-sm font-semibold text-gray-400 mb-2">Sources:</h4>
                <div className="flex flex-wrap gap-2">
                    {groundingPart.sources.map((source, index) => (
                        <a 
                            key={index} 
                            href={source.uri} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="text-xs bg-gray-700 hover:bg-gray-600 text-blue-300 px-2 py-1 rounded-full transition-colors"
                        >
                            {index + 1}. {source.title || new URL(source.uri).hostname}
                        </a>
                    ))}
                </div>
            </div>
        )}
        {isModel && textContent && (
          <div className="flex items-center space-x-2 mt-3 text-gray-400">
            <button onClick={handleCopy} className="p-1.5 hover:bg-gray-700 rounded-full transition-colors">
              {copied ? <CheckIcon className="w-4 h-4 text-green-400" /> : <ClipboardIcon className="w-4 h-4" />}
            </button>
            <button onClick={() => handleFeedback('like')} className={`p-1.5 hover:bg-gray-700 rounded-full transition-colors ${feedback === 'like' ? 'text-blue-400' : ''}`}>
              <HandThumbUpIcon className="w-4 h-4" />
            </button>
            <button onClick={() => handleFeedback('dislike')} className={`p-1.5 hover:bg-gray-700 rounded-full transition-colors ${feedback === 'dislike' ? 'text-red-400' : ''}`}>
              <HandThumbDownIcon className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default ChatMessage;
