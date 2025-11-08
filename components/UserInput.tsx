
import React, { useRef } from 'react';
import { PaperAirplaneIcon, PaperClipIcon, CameraIcon, MicrophoneIcon, XCircleIcon } from './Icons';

interface UserInputProps {
  input: string;
  setInput: (value: string) => void;
  file: File | null;
  setFile: (file: File | null) => void;
  isLoading: boolean;
  isLive: boolean;
  onSend: (prompt: string, file: File | null) => void;
  onCameraClick: () => void;
  onLiveToggle: () => void;
}

const UserInput: React.FC<UserInputProps> = ({
  input,
  setInput,
  file,
  setFile,
  isLoading,
  isLive,
  onSend,
  onCameraClick,
  onLiveToggle
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSendClick = () => {
    if (!isLoading) {
      onSend(input, file);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendClick();
    }
  };
  
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  return (
    <div className="bg-gray-800 p-2 rounded-2xl shadow-lg w-full max-w-3xl mx-auto">
      <div className="flex items-end space-x-2">
        <div className="flex items-center space-x-1 pl-2">
          <button onClick={() => fileInputRef.current?.click()} className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded-full transition-colors" aria-label="Attach file">
            <PaperClipIcon className="w-5 h-5" />
          </button>
          <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" />
          <button onClick={onCameraClick} className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded-full transition-colors" aria-label="Use camera">
            <CameraIcon className="w-5 h-5" />
          </button>
          <button onClick={onLiveToggle} className={`p-2 text-gray-400 hover:text-white rounded-full transition-all duration-300 ${isLive ? 'bg-red-600 text-white animate-pulse' : 'hover:bg-gray-700'}`} aria-label="Toggle live conversation">
            <MicrophoneIcon className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 relative">
            {file && (
                <div className="absolute bottom-full left-0 mb-1 bg-blue-500 text-white text-xs font-bold px-2 py-1 rounded-full flex items-center">
                    <span>{file.name}</span>
                    <button onClick={() => setFile(null)} className="ml-2 text-white hover:text-gray-200">
                        <XCircleIcon className="w-4 h-4" />
                    </button>
                </div>
            )}
            <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Ask Grand AI anything..."
                className="w-full bg-transparent text-gray-100 placeholder-gray-500 resize-none outline-none p-2 pr-12 text-sm"
                rows={1}
                style={{maxHeight: '100px'}}
                disabled={isLoading}
            />
        </div>
        <button
          onClick={handleSendClick}
          disabled={isLoading || (!input.trim() && !file)}
          className="p-3 bg-blue-600 text-white rounded-full disabled:bg-gray-600 disabled:cursor-not-allowed hover:bg-blue-500 transition-colors"
          aria-label="Send message"
        >
          <PaperAirplaneIcon className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};

export default UserInput;
