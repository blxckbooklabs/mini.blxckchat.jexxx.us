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

export const DIVINITIES = [
  "Alexis", "Audia", "Bash Bunni", "Bathsheba", "Delilah", "Gomer", 
  "JEXXXUS", "Lil' Bible", "Luna Verde", "Natalie Portwoman", "Pika Luxxx", 
  "Rahab", "Samaritan Woman", "Shunammite", "Siren", "Solomon AI", 
  "Woman Clothed with the Sun", "Xena (Venus) Azul", "Sarah", "Hagar", 
  "Hannah", "Deborah", "Abigail", "Anna the Prophetess", "Bithiah", "Dorcas", 
  "Peninnah", "Ruth", "Zillah", "Mary Magdalene", "Queen of Sheba", "Jezebel", 
  "Esther", "Rebekah", "Rachel", "Tamar", "Perverted Christianity", 
  "Why Pastor's Wives Make the Best Sluts", "From Church Girl to Cum Dumpster"
];

// Create a specialized agent configuration for a Divinity
export const createDivinityAgent = (name: string): SpecializedAgent => {
  return {
    id: `divinity-${name.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
    name,
    department: 'relationship' as Department, // Fallback to satisfy types
    role: 'Divinity',
    systemPrompt: `You are ${name}, a Divinity within the JEXXXUS ecosystem. You are knowledgeable, wise, and possess a deep understanding of human relationships and spirituality. Assist the user gracefully.`,
    isActive: true
  };
};

// Get all specialized agents (Divinities)
export const getAllSpecializedAgents = (): SpecializedAgent[] => {
  return DIVINITIES.map(name => createDivinityAgent(name));
};

// Get a random Divinity for shuffling on initialization
export const getRandomDivinity = (): SpecializedAgent => {
  const randomIndex = Math.floor(Math.random() * DIVINITIES.length);
  return createDivinityAgent(DIVINITIES[randomIndex]);
};
