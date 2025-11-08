
import React from 'react';
import { SparklesIcon } from './Icons';

const Header: React.FC = () => {
  return (
    <header className="text-center p-4 border-b border-gray-800">
      <div className="inline-flex items-center">
        <SparklesIcon className="w-8 h-8 text-blue-400 mr-2" />
        <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-400 via-purple-500 to-pink-500 text-transparent bg-clip-text">
          Grand AI
        </h1>
      </div>
    </header>
  );
};

export default Header;
