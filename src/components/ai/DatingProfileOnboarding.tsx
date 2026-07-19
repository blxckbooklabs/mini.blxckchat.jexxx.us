"use client";
import React, { useState } from 'react';
import { Gender, DatingProfileAgent } from '../../types/ai-agent';
import { DatingProfileSelector } from './DatingProfileSelector';
import { DatingProfileCard } from './DatingProfileCard';
import { useAgent } from '../../contexts/AgentContext';
import { track } from '@vercel/analytics';

interface DatingProfileOnboardingProps {
  onComplete: () => void;
}

export const DatingProfileOnboarding: React.FC<DatingProfileOnboardingProps> = ({ onComplete }) => {
  const { selectDatingProfileAgent, createNewConversation, sendMessageToDatingProfileAgent } = useAgent();
  
  const [step, setStep] = useState<'gender' | 'select' | 'profile' | 'complete'>('gender');
  const [userGender, setUserGender] = useState<Gender | null>(null);
  const [selectedProfile, setSelectedProfile] = useState<DatingProfileAgent | null>(null);

  const handleGenderSelect = (gender: Gender) => {
    setUserGender(gender);
    track('Onboarding Gender Selected', { gender });
    setStep('select');
  };

  const handleProfileSelect = (profile: DatingProfileAgent) => {
    setSelectedProfile(profile);
    setStep('profile');
  };

  const handleStartConversation = async () => {
    if (selectedProfile) {
      // Track onboarding completed
      track('Onboarding Completed', { profileName: selectedProfile.name });

      // Select the agent in the agent context
      selectDatingProfileAgent(selectedProfile.id);
      
      // Create a new conversation
      await createNewConversation();
      
      // Send an initial welcome message
      const welcomeMessage = `Hi there! I'm ${selectedProfile.name}. Welcome to BLXCKBOOK! As we get to know each other, I'll help you discover how this platform can enhance your relationships. What brings you here today?`;
      await sendMessageToDatingProfileAgent(selectedProfile.id, welcomeMessage);
      
      // Complete the onboarding
      setStep('complete');
      onComplete();
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b">
        <div className="container mx-auto py-4 px-4">
          <h1 className="text-2xl font-bold text-primary">BLXCKBOOK</h1>
        </div>
      </header>

      {/* Content */}
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-4xl">
          {/* Gender Selection Step */}
          {step === 'gender' && (
            <div className="bg-white rounded-lg shadow-lg p-8 animate-fade-in">
              <h2 className="text-2xl font-bold text-center mb-2">Welcome to BLXCKBOOK</h2>
              <p className="text-gray-600 text-center mb-8">
                To personalize your experience, we'll match you with AI profiles that can help you learn
                about our platform's relationship management features.
              </p>
              
              <h3 className="text-lg font-semibold text-center mb-6">
                Please select your gender to continue
              </h3>
              
              <div className="flex justify-center gap-4">
                <button
                  onClick={() => handleGenderSelect('male')}
                  className="py-3 px-8 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors font-medium"
                >
                  Male
                </button>
                <button
                  onClick={() => handleGenderSelect('female')}
                  className="py-3 px-8 bg-pink-500 text-white rounded-lg hover:bg-pink-600 transition-colors font-medium"
                >
                  Female
                </button>
              </div>
              
              <p className="text-xs text-gray-500 text-center mt-6">
                This information is only used to personalize your onboarding experience.
              </p>
            </div>
          )}

          {/* Profile Selection Step */}
          {step === 'select' && userGender && (
            <DatingProfileSelector 
              userGender={userGender}
              onSelect={handleProfileSelect}
            />
          )}

          {/* Profile Detail Step */}
          {step === 'profile' && selectedProfile && (
            <div className="max-w-md mx-auto animate-fade-in">
              <DatingProfileCard 
                profile={selectedProfile}
                onStartConversation={handleStartConversation}
              />
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-white border-t py-4 px-4">
        <div className="container mx-auto flex justify-between items-center">
          <p className="text-sm text-gray-500">
            &copy; {new Date().getFullYear()} BLXCKBOOK
          </p>
          <button 
            onClick={onComplete}
            className="text-sm text-primary hover:underline"
          >
            Skip Onboarding
          </button>
        </div>
      </footer>
    </div>
  );
};
