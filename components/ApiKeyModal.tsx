
import React from 'react';
import { KeyIcon } from './Icons';

interface ApiKeyModalProps {
    onSelectKey: () => void;
}

const ApiKeyModal: React.FC<ApiKeyModalProps> = ({ onSelectKey }) => {
    return (
        <div className="fixed inset-0 bg-gray-900/80 backdrop-blur-sm flex items-center justify-center z-50">
            <div className="bg-gray-800 border border-gray-700 rounded-2xl p-8 max-w-md w-full text-center shadow-2xl">
                <div className="mx-auto bg-blue-900/50 w-16 h-16 rounded-full flex items-center justify-center border-2 border-blue-500">
                    <KeyIcon className="w-8 h-8 text-blue-300" />
                </div>
                <h2 className="text-2xl font-bold mt-6 text-white">API Key Required</h2>
                <p className="mt-2 text-gray-400">
                    To use Grand AI, please select an API key. Your key is used to access the Gemini API and is not stored by us.
                </p>
                <p className="mt-4 text-xs text-gray-500">
                    For information about pricing and billing, please visit the{' '}
                    <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline">
                        official documentation
                    </a>.
                </p>
                <button
                    onClick={onSelectKey}
                    className="mt-8 w-full bg-blue-600 text-white font-semibold py-3 px-4 rounded-lg hover:bg-blue-500 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-400 focus:ring-opacity-75"
                >
                    Select API Key
                </button>
            </div>
        </div>
    );
};

export default ApiKeyModal;
