"use client";
import React from 'react';
import { SpecializedAgent, DatingProfileAgent } from '../../types/ai-agent';
import { AgentAvatar } from './AgentAvatar';
import { useAgent } from '../../contexts/AgentContext';

interface EnhancedAgentSelectorProps {
  onClose: () => void;
}

export const EnhancedAgentSelector: React.FC<EnhancedAgentSelectorProps> = ({ onClose }) => {
  const { 
    solomon, 
    specializedAgents,
    datingProfileAgents, 
    activeAgent, 
    selectAgent,
    selectDatingProfileAgent
  } = useAgent();

  // Group agents by department
  const agentsByDepartment: Record<string, SpecializedAgent[]> = {};
  specializedAgents.forEach(agent => {
    if (!agentsByDepartment[agent.department]) {
      agentsByDepartment[agent.department] = [];
    }
    agentsByDepartment[agent.department].push(agent);
  });

  // Group dating profile agents by gender
  const datingProfilesByGender: Record<string, DatingProfileAgent[]> = {
    male: [],
    female: []
  };
  
  datingProfileAgents.forEach(agent => {
    if (agent.gender === 'male') {
      datingProfilesByGender.male.push(agent);
    } else {
      datingProfilesByGender.female.push(agent);
    }
  });

  const handleAgentSelect = (agentId: string) => {
    selectAgent(agentId);
    onClose();
  };

  const handleDatingProfileSelect = (agentId: string) => {
    selectDatingProfileAgent(agentId);
    onClose();
  };

  return (
    <div className="bg-card text-foreground rounded-lg shadow-xl border border-border/30 w-72 max-h-[70vh] overflow-hidden flex flex-col animate-fade-in">
      <div className="p-4 border-b border-border/30 bg-muted/30">
        <h3 className="font-bold text-lg text-foreground">Select an AI Agent</h3>
        <p className="text-sm text-muted-foreground">Choose which AI agent you want to chat with</p>
      </div>

      <div className="overflow-y-auto flex-grow">
        {/* Department groups */}
        {Object.entries(agentsByDepartment).map(([department, agents]) => (
          <div key={department} className="p-2 border-b border-border/30">
            <h4 className="text-xs font-semibold uppercase text-muted-foreground px-2 py-1 tracking-wide">
              {department === 'relationship' ? 'Divinities' : department}
            </h4>
            
            {agents.map(agent => (
              <button
                key={agent.id}
                onClick={() => handleAgentSelect(agent.id)}
                className={`w-full flex items-center p-3 rounded-lg transition-colors ${
                  activeAgent === agent.id 
                    ? 'bg-primary/10 border border-primary/30' 
                    : 'hover:bg-muted'
                }`}
              >
                <AgentAvatar
                  src={agent.avatar}
                  name={agent.name}
                  size="md"
                />
                <div className="ml-3 text-left">
                  <div className="font-medium text-foreground">{agent.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {agent.role}
                  </div>
                </div>
                {activeAgent === agent.id && (
                  <div className="ml-auto">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-primary" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                  </div>
                )}
              </button>
            ))}
          </div>
        ))}
      </div>

      <div className="p-3 border-t border-border/30 bg-muted/30">
        <button
          onClick={onClose}
          className="w-full py-2 px-4 bg-muted hover:bg-muted/80 text-foreground rounded-lg transition-colors border border-border/30"
        >
          Cancel
        </button>
      </div>
    </div>
  );
};
