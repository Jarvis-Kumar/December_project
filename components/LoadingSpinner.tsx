
import React from 'react';

interface LoadingSpinnerProps {
    message?: string;
    size?: 'sm' | 'md' | 'lg' | string;
}

const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({ message, size }) => {
  const spinnerSize = size === 'sm' ? 'w-5 h-5 border-2' : size === 'lg' ? 'w-20 h-20 border-4' : 'w-16 h-16 border-4';
  return (
    <div className="flex flex-col items-center justify-center p-2">
      <div className={`${spinnerSize} border-dashed rounded-full animate-spin border-cyan-500`}></div>
      {message && <p className="mt-4 text-center text-gray-300">{message}</p>}
    </div>
  );
};

export default LoadingSpinner;