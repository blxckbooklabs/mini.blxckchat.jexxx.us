"use client";
import React from 'react';
import { DatingProfileAgent } from '../../types/ai-agent';
import { AgentAvatar } from './AgentAvatar';

interface DatingProfileCardProps {
  profile: DatingProfileAgent;
  onStartConversation: () => void;
  className?: string;
}

export const DatingProfileCard: React.FC<DatingProfileCardProps> = ({ 
  profile,
  onStartConversation,
  className = ''
}) => {
  return (
    <div className={`bg-white rounded-lg shadow-lg overflow-hidden ${className}`}>
      {/* Header/Cover Image */}
      <div className="h-24 bg-gradient-to-r from-primary/80 to-primary-dark/80"></div>
      
      {/* Profile Info */}
      <div className="px-6 pb-6">
        {/* Avatar (positioned to overlap the header) */}
        <div className="flex justify-center -mt-12 mb-4">
          <AgentAvatar
            src={profile.avatar}
            name={profile.name}
            size="xl"
            className="ring-4 ring-white"
          />
        </div>
        
        {/* Name and Basic Info */}
        <div className="text-center mb-4">
          <h2 className="text-2xl font-bold">{profile.name}, {profile.age}</h2>
          <p className="text-gray-600">{profile.occupation}</p>
        </div>
        
        {/* Bio */}
        <div className="mb-6">
          <h3 className="text-sm uppercase font-semibold text-gray-500 mb-2">About Me</h3>
          <p className="text-gray-700 whitespace-pre-line">
            {profile.bio}
          </p>
        </div>
        
        {/* Interests */}
        <div className="mb-6">
          <h3 className="text-sm uppercase font-semibold text-gray-500 mb-2">Interests</h3>
          <div className="flex flex-wrap gap-2">
            {profile.interests.map((interest, index) => (
              <span 
                key={index}
                className="bg-gray-100 text-gray-700 px-3 py-1 rounded-full text-sm"
              >
                {interest}
              </span>
            ))}
          </div>
        </div>
        
        {/* Conversation Starters */}
        <div className="mb-6">
          <h3 className="text-sm uppercase font-semibold text-gray-500 mb-2">Conversation Starters</h3>
          <div className="space-y-2">
            {profile.conversationStarters.map((starter, index) => (
              <p 
                key={index}
                className="p-3 border border-gray-200 rounded-lg text-gray-700 hover:bg-gray-50 cursor-pointer transition-colors"
              >
                "{starter}"
              </p>
            ))}
          </div>
        </div>
        
        {/* CTA Button */}
        <button
          onClick={onStartConversation}
          className="w-full py-3 bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors font-medium"
        >
          Start Conversation
        </button>
      </div>
    </div>
  );
};
