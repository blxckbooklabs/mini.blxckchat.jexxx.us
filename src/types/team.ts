import { AdminRole } from "../utils/admin-auth";

// Re-export AdminRole for components that need it
export type { AdminRole };

// Department types for the team management system
export type Department = 
  | 'research'
  | 'development'
  | 'design'
  | 'it_support'
  | 'content'
  | 'graphics'
  | 'video'
  | 'marketing'
  | 'relationship'
  | 'leadership';

// Specific role titles within departments
export type TeamRole = {
  title: string;
  department: Department;
  description: string;
};

// Standardized social media platforms
export type SocialPlatform = 'linkedin' | 'github' | 'twitter' | 'instagram' | 'youtube' | 'behance' | 'dribbble' | 'medium';

// Contact information for team members
export type ContactInfo = {
  email: string;
  phone?: string;
  whatsapp?: string;
  socials: {
    platform: SocialPlatform;
    url: string;
    username: string;
  }[];
};

// Team member type including all required information
export type TeamMember = {
  id: string;
  name: string;
  avatarUrl?: string;
  role: TeamRole;
  adminRole: AdminRole;
  bio: string;
  skills: string[];
  contact: ContactInfo;
  joinedAt: string;
  isActive: boolean;
  // Custom permissions beyond the standard role-based permissions
  permissions?: string[];
  // Additional metadata specific to the role
  metadata?: Record<string, any>;
};

// Message type for internal communication
export type TeamMessage = {
  id: string;
  senderId: string;
  recipientId: string;
  subject: string;
  content: string;
  createdAt: string;
  readAt?: string;
  attachments?: {
    name: string;
    url: string;
    type: string;
    size: number;
  }[];
};

// Department information including statistics
export type DepartmentInfo = {
  id: Department;
  name: string;
  description: string;
  icon: string;
  teamCount: number;
  activeProjects?: number;
};

// Department-specific permissions map
export const DEPARTMENT_PERMISSIONS: Record<Department, string[]> = {
  research: ['research.view', 'research.create', 'research.edit'],
  development: ['codebase.view', 'codebase.edit', 'deployment.view', 'deployment.trigger'],
  design: ['design.view', 'design.create', 'design.edit', 'design.approve'],
  it_support: ['system.view', 'system.troubleshoot', 'system.manage', 'user.support'],
  content: ['content.view', 'content.create', 'content.edit', 'content.publish'],
  graphics: ['graphics.view', 'graphics.create', 'graphics.edit', 'graphics.approve'],
  video: ['video.view', 'video.create', 'video.edit', 'video.publish'],
  marketing: ['marketing.view', 'marketing.create', 'marketing.campaign', 'marketing.analyze'],
  relationship: ['relationship.view', 'relationship.consult', 'relationship.data', 'ai.train'],
  leadership: ['team.view', 'team.manage', 'finances.view', 'strategy.develop']
};

// Mapping of departments to their readable names
export const DEPARTMENT_NAMES: Record<Department, string> = {
  research: 'Research',
  development: 'Development',
  design: 'UX/UI Design',
  it_support: 'IT Support',
  content: 'Content Creation',
  graphics: 'Graphic Design',
  video: 'Video Production',
  marketing: 'Marketing',
  relationship: 'Relationship Expertise',
  leadership: 'Leadership'
};

// Icons for each department (using Lucide icon names)
export const DEPARTMENT_ICONS: Record<Department, string> = {
  research: 'Search',
  development: 'Code',
  design: 'Palette',
  it_support: 'ServerCog',
  content: 'FileText',
  graphics: 'Image',
  video: 'Video',
  marketing: 'TrendingUp',
  relationship: 'Heart',
  leadership: 'Crown'
};
