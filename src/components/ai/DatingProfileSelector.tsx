"use client";
import React, { useState } from 'react';
import { DatingProfileAgent, Gender } from '../../types/ai-agent';
import { AgentAvatar } from './AgentAvatar';
import { useAgent } from '../../contexts/AgentContext';
import { track } from '@vercel/analytics';

interface DatingProfileSelectorProps {
  userGender: Gender;
  onSelect: (agent: DatingProfileAgent) => void;
  onClose?: () => void;
}

export const DatingProfileSelector: React.FC<DatingProfileSelectorProps> = ({ 
  userGender,
  onSelect,
  onClose 
}) => {
  const { getDatingProfileAgentsByGender } = useAgent();
  const [selectedProfile, setSelectedProfile] = useState<string | null>(null);
  
  // Show dating profiles of opposite gender
  const oppositeGender: Gender = userGender === 'male' ? 'female' : 'male';
  const datingProfiles = getDatingProfileAgentsByGender(oppositeGender);
  
  const handleProfileSelect = (agent: DatingProfileAgent) => {
    setSelectedProfile(agent.id);
    track('Dating Profile Selected', { profileName: agent.name, profileId: agent.id });
    onSelect(agent);
    if (onClose) {
      onClose();
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-xl border border-gray-200 w-full max-w-2xl max-h-[80vh] overflow-hidden flex flex-col animate-fade-in">
      <div className="p-6 border-b bg-gradient-to-r from-primary to-primary-dark text-white">
        <h2 className="font-bold text-2xl">Choose Your Match</h2>
        <p className="text-white/80">
          Our AI profiles will guide you through the BLXCKBOOK experience, showing you how to manage meaningful relationships before you connect with real people.
        </p>
      </div>

      <div className="overflow-y-auto flex-grow p-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {datingProfiles.map(profile => (
            <div 
              key={profile.id}
              role="button"
              tabIndex={0}
              aria-label={`Choose ${profile.name}`}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); handleProfileSelect(profile); } }}
              onClick={() => handleProfileSelect(profile)}
              className={`border rounded-lg p-4 cursor-pointer transition-all hover:shadow-md ${
                selectedProfile === profile.id 
                  ? 'ring-2 ring-primary border-primary' 
                  : 'hover:border-gray-300'
              }`}
            >
              <div className="flex items-start space-x-4">
                <AgentAvatar
                  src={profile.avatar}
                  name={profile.name}
                  size="lg"
                />
                <div className="flex-1">
                  <h3 className="font-semibold text-lg">{profile.name}, {profile.age}</h3>
                  <p className="text-gray-600">{profile.occupation}</p>
                  
                  <div className="mt-2">
                    <h4 className="text-sm font-medium text-gray-700">Interests</h4>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {profile.interests.slice(0, 3).map((interest, index) => (
                        <span 
                          key={index}
                          className="bg-gray-100 text-gray-700 px-2 py-0.5 rounded-full text-xs"
                        >
                          {interest}
                        </span>
                      ))}
                      {profile.interests.length > 3 && (
                        <span className="text-xs text-gray-500">+{profile.interests.length - 3} more</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="mt-3 border-t pt-3">
                <p className="text-sm line-clamp-3 text-gray-600">
                  {profile.bio.split('\n\n')[0]}
                </p>
                <button className="mt-2 text-xs text-primary hover:underline">
                  View Full Profile
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {onClose && (
        <div className="p-3 border-t bg-gray-50 flex justify-between">
          <button
            onClick={onClose}
            className="py-2 px-4 bg-gray-200 hover:bg-gray-300 rounded-lg transition-colors"
          >
            Cancel
          </button>
          
          <button
            onClick={() => {
              const selectedAgent = datingProfiles.find(p => p.id === selectedProfile);
              if (selectedAgent) {
                onSelect(selectedAgent);
              }
              if (onClose) onClose();
            }}
            disabled={!selectedProfile}
            className={`py-2 px-4 rounded-lg transition-colors ${
              selectedProfile 
                ? 'bg-primary text-white hover:bg-primary-dark' 
                : 'bg-gray-200 text-gray-500 cursor-not-allowed'
            }`}
          >
            Continue
          </button>
        </div>
      )}
    </div>
  );
};
