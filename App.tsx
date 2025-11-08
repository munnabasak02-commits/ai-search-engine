
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Message, Role } from './types';
import { generateResponse, startLiveSession, stopLiveSession, LiveSession } from './services/geminiService';
import ChatMessage from './components/ChatMessage';
import UserInput from './components/UserInput';
import Header from './components/Header';
import CameraView from './components/CameraView';
import ApiKeyModal from './components/ApiKeyModal';

// Extend the Window interface to include aistudio
declare global {
  // Fix: Use a named interface for aistudio to resolve declaration conflicts.
  interface AIStudio {
    hasSelectedApiKey: () => Promise<boolean>;
    openSelectKey: () => Promise<void>;
  }
  interface Window {
    aistudio?: AIStudio;
  }
}

const App: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: Role.MODEL,
      parts: [{ type: 'text', content: "Hello! I'm Grand AI. How can I assist you today?" }],
      timestamp: Date.now(),
    },
  ]);
  const [input, setInput] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showCamera, setShowCamera] = useState(false);
  const [isLive, setIsLive] = useState(false);
  const [liveTranscription, setLiveTranscription] = useState('');
  const [apiKeyReady, setApiKeyReady] = useState(false);

  const liveSessionRef = useRef<LiveSession | null>(null);
  const chatHistoryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatHistoryRef.current?.scrollTo(0, chatHistoryRef.current.scrollHeight);
  }, [messages]);

  const checkApiKey = useCallback(async () => {
    if (window.aistudio) {
      const hasKey = await window.aistudio.hasSelectedApiKey();
      setApiKeyReady(hasKey);
    } else {
       // If aistudio is not available, assume API_KEY is in env
      setApiKeyReady(true);
    }
  }, []);

  useEffect(() => {
    checkApiKey();
  }, [checkApiKey]);

  const handleSend = async (prompt: string, inputFile: File | null) => {
    if (!prompt && !inputFile) return;

    setIsLoading(true);
    setError(null);
    const userMessage: Message = {
      role: Role.USER,
      parts: [],
      timestamp: Date.now(),
    };
    if (prompt) userMessage.parts.push({ type: 'text', content: prompt });
    if (inputFile) {
      const reader = new FileReader();
      reader.onloadend = async () => {
        userMessage.parts.push({ type: 'image', content: reader.result as string, mimeType: inputFile.type });
        setMessages(prev => [...prev, userMessage]);
        try {
          const response = await generateResponse(prompt, inputFile);
          setMessages(prev => [...prev, response]);
        } catch (err: any) {
          setError(err.message);
        } finally {
          setIsLoading(false);
        }
      };
      reader.readAsDataURL(inputFile);
    } else {
      setMessages(prev => [...prev, userMessage]);
      try {
        const response = await generateResponse(prompt, null);
        setMessages(prev => [...prev, response]);
      } catch (err: any) {
        setError(err.message);
        if (err.message?.includes('Requested entity was not found.')) {
            setApiKeyReady(false);
        }
      } finally {
        setIsLoading(false);
      }
    }

    setInput('');
    setFile(null);
  };

  const handleCameraCapture = (imageDataUrl: string) => {
    const blob = atob(imageDataUrl.split(',')[1]);
    const arrayBuffer = new ArrayBuffer(blob.length);
    const uint8Array = new Uint8Array(arrayBuffer);
    for (let i = 0; i < blob.length; i++) {
      uint8Array[i] = blob.charCodeAt(i);
    }
    const capturedFile = new File([uint8Array], 'capture.jpeg', { type: 'image/jpeg' });
    setFile(capturedFile);
    setShowCamera(false);
  };

  const toggleLiveConversation = async () => {
    if (isLive) {
      stopLiveSession(liveSessionRef.current);
      liveSessionRef.current = null;
      setIsLive(false);
      setLiveTranscription('');
    } else {
      setIsLive(true);
      setError(null);
      setLiveTranscription('Connecting to live session...');
      try {
        liveSessionRef.current = await startLiveSession(
          (transcription: string) => {
            setLiveTranscription(prev => prev + transcription);
          },
          (turn) => {
             setMessages(prev => [...prev, turn.user, turn.model]);
             setLiveTranscription('');
          },
          (err: Error) => {
            setError(`Live session error: ${err.message}`);
            setIsLive(false);
          }
        );
      } catch (err: any) {
        setError(err.message);
        setIsLive(false);
        setLiveTranscription('');
         if (err.message?.includes('API key not found.')) {
            setApiKeyReady(false);
        }
      }
    }
  };

  return (
    <div className="flex flex-col h-screen bg-gray-900 text-gray-100 font-sans">
      {!apiKeyReady ? (
        <ApiKeyModal onSelectKey={() => {
            if (window.aistudio) {
                window.aistudio.openSelectKey();
                // Assume key selection is successful and optimistically update UI
                setApiKeyReady(true);
            }
        }} />
      ) : showCamera ? (
        <CameraView onCapture={handleCameraCapture} onClose={() => setShowCamera(false)} />
      ) : (
        <>
          <Header />
          <div ref={chatHistoryRef} className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">
            {messages.map((msg) => (
              <ChatMessage key={msg.timestamp} message={msg} />
            ))}
            {isLoading && <ChatMessage isLoading />}
            {error && <div className="text-red-400 bg-red-900/50 p-3 rounded-lg text-center">{error}</div>}
          </div>
          <div className="p-4 bg-gray-900/80 backdrop-blur-sm border-t border-gray-700">
             {isLive && (
                <div className="text-center mb-2 p-3 bg-blue-900/50 rounded-lg animate-pulse">
                    <p className="font-semibold">Live Conversation Active</p>
                    <p className="text-sm text-gray-300 min-h-[1.25rem]">{liveTranscription || 'Listening...'}</p>
                </div>
            )}
            <UserInput
              input={input}
              setInput={setInput}
              file={file}
              setFile={setFile}
              isLoading={isLoading}
              isLive={isLive}
              onSend={handleSend}
              onCameraClick={() => setShowCamera(true)}
              onLiveToggle={toggleLiveConversation}
            />
          </div>
        </>
      )}
    </div>
  );
};

export default App;
