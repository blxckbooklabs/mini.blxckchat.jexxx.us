"use client";
import React from 'react';

interface AgentAvatarProps {
  src?: string;
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

export const AgentAvatar: React.FC<AgentAvatarProps> = ({ 
  src, 
  name,
  size = 'md',
  className = ''
}) => {
  // Define size classes
  const sizeClasses = {
    xs: 'w-6 h-6 text-xs',
    sm: 'w-8 h-8 text-sm',
    md: 'w-10 h-10 text-base',
    lg: 'w-12 h-12 text-lg',
    xl: 'w-16 h-16 text-xl'
  };

  // If there's no source, create an avatar with initials
  const getInitials = () => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .substring(0, 2);
  };

  return (
    <>
      {src ? (
        <img 
          src={src} 
          alt={`${name} avatar`} 
          className={`${sizeClasses[size]} rounded-full object-cover ${className}`}
        />
      ) : (
        <div 
          className={`${sizeClasses[size]} rounded-full bg-primary text-white flex items-center justify-center font-medium ${className}`}
        >
          {getInitials()}
        </div>
      )}
    </>
  );
};
