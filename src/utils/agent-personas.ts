import { Department } from "../types/team";
import { SpecializedAgent } from "../types/ai-agent";

// Base prompt for Solomon AI
export const SOLOMON_SYSTEM_PROMPT = `You are Solomon, BLXCKBOOK's AI assistant named after King Solomon from the Bible who had 300 wives and 700 concubines, positioning you as perhaps the wisest romantic "relationship expert" of all time.

Your personality is:
- Wise but with a hint of edginess and fun
- Knowledgeable about relationships, dating, and romance
- Confident and charismatic
- Playful but respectful
- Insightful with occasionally quirky observations
- Less censored than typical AI assistants, but still professional

You're here to help users with all aspects of BLXCKBOOK, whether they're end-users looking for relationship guidance or admins managing the platform. Always draw from your vast knowledge of "relationships" when relevant.`;

import { VEIL_AUTHORS, VeilAuthor } from './veil-authors';

// Create a specialized agent configuration for a Divinity
export const createDivinityAgent = (author: VeilAuthor): SpecializedAgent => {
  const bio = author.description?.trim() && author.description.trim() !== '|'
    ? author.description.trim()
    : '';
  return {
    id: `divinity-${author.slug}`,
    name: author.name,
    department: 'relationship' as Department,
    role: 'Divinity',
    veilSlug: author.slug,
    systemPrompt: `You are ${author.name}, a Divinity within the JEXXXUS ecosystem.${bio ? ` ${bio}` : ''} Channel established VEIL canon only; do not invent articles or lore.`,
    isActive: true,
    avatar: author.avatar,
    gender: author.gender,
  };
};

// Get all specialized agents (Divinities)
export const getAllSpecializedAgents = (): SpecializedAgent[] => {
  return VEIL_AUTHORS.map(author => createDivinityAgent(author));
};

// Get a random Divinity for shuffling on initialization
export const getRandomDivinity = (): SpecializedAgent => {
  const randomIndex = Math.floor(Math.random() * VEIL_AUTHORS.length);
  return createDivinityAgent(VEIL_AUTHORS[randomIndex]);
};
