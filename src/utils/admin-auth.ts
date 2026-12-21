import type { UserResource as User, ExternalAccountResource as ExternalAccount } from "@clerk/types";

export type AuthProvider = 'github' | 'google' | 'notion';
export type AdminRole = 'super_admin' | 'admin' | 'collaborator';

/**
 * UI-HINT ONLY: Reads Clerk `publicMetadata.role` (server-assigned via Clerk Backend API).
 * Client-side checks in this module must NEVER be treated as a server-side authorization boundary.
 * Client-side writes to `publicMetadata` are disabled; role assignment must occur server-side.
 */
export const checkAdminPermissions = async (user: User | null): Promise<boolean> => {
  if (!user) return false;
  return getUserAdminRole(user) !== null;
};

/**
 * Checks if the user has GitHub organization access
 */
export const hasGitHubAdminAccess = async (user: User | null): Promise<boolean> => {
  if (!user) return false;
  
  try {
    // Get GitHub accounts connected to this user
    const githubAccounts = user.externalAccounts.filter(
      (account: ExternalAccount) => account.provider === 'github'
    );
    
    if (githubAccounts.length === 0) {
      return false;
    }
    
    // Get the primary GitHub account connected to this user
    const githubAccount = githubAccounts[0];
    const organizationName = process.env.NEXT_PUBLIC_GITHUB_ORG_NAME;
    
    if (!organizationName) {
      console.warn("GitHub organization name not configured");
      return false;
    }
    
    // Get organization membership from the GitHub account data
    // When Clerk authenticates a user via GitHub with 'read:org' scope,
    // it stores the user's organization memberships in the accountData
    const accountData = (githubAccount as any).accountData as any;
    
    // First, check for organizations field which contains org names directly
    if (accountData?.organizations && Array.isArray(accountData.organizations)) {
      const userOrgs = accountData.organizations;
      if (userOrgs.includes(organizationName)) {
        return true;
      }
    }
    
    // As a fallback, check if organizations are stored in a different format
    // Some Clerk versions store it differently
    if (accountData?.orgs && Array.isArray(accountData.orgs)) {
      const orgNames = accountData.orgs.map((org: any) => 
        typeof org === 'string' ? org : org.login || org.name
      );
      if (orgNames.includes(organizationName)) {
        return true;
      }
    }
    
    return false;
    
  } catch (error) {
    console.error("Error checking GitHub admin access:", error);
    return false;
  }
};

/**
 * Checks if the user has a Google Workspace email on the blackbook.love domain
 */
export const hasGoogleWorkspaceAccess = async (user: User | null): Promise<boolean> => {
  if (!user) return false;
  
  try {
    // Get Google accounts connected to this user
    const googleAccounts = user.externalAccounts.filter(
      (account: ExternalAccount) => account.provider === 'google'
    );
    
    if (googleAccounts.length === 0) {
      return false;
    }
    
    // Check if the email domain matches blackbook.love
    const googleAccount = googleAccounts[0];
    const emailData = googleAccount.emailAddress;
    
    return !!(emailData && emailData.endsWith('@blackbook.love'));
    
  } catch (error) {
    console.error("Error checking Google Workspace admin access:", error);
    return false;
  }
};

/**
 * Checks if the user has access to the Notion teamspace
 */
export const hasNotionAccess = async (user: User | null): Promise<boolean> => {
  if (!user) return false;
  
  try {
    // Get Notion accounts connected to this user
    const notionAccounts = user.externalAccounts.filter(
      (account: ExternalAccount) => account.provider === 'notion'
    );
    
    if (notionAccounts.length === 0) {
      return false;
    }
    
    const notionAccount = notionAccounts[0];
    const teamspaceName = process.env.NEXT_PUBLIC_NOTION_TEAMSPACE_NAME;
    
    if (!teamspaceName) {
      console.warn("Notion teamspace name not configured");
      return false;
    }
    
    // Get teamspace membership from the account data
    // This relies on Notion OAuth integration with proper scopes
    const accountData = (notionAccount as any).accountData as any;
    
    // Check if user is a member of the specified teamspace
    if (accountData?.workspaces) {
      const teamspaces = accountData.workspaces;
      return teamspaces.some((teamspace: any) => 
        teamspace.name === teamspaceName || 
        teamspace.id === teamspaceName
      );
    }
    
    return false;
  } catch (error) {
    console.error("Error checking Notion teamspace access:", error);
    return false;
  }
};

/**
 * Get the admin provider that granted the user admin access
 */
export const getAdminProvider = (user: User | null): AuthProvider | null => {
  if (!user) return null;
  
  const metadata = user.publicMetadata;
  return metadata?.adminProvider as AuthProvider || null;
};

/**
 * Checks if the current user should be allowed to access the admin interface
 * @param requiredRole The minimum role required for access (defaults to 'collaborator')
 */
export const isAuthorizedAdmin = async (
  user: User | null, 
  requiredRole: AdminRole = 'collaborator'
): Promise<boolean> => {
  if (!user) return false;
  
  // If we've already verified and cached their admin status in metadata, check their role
  const userRole = getUserAdminRole(user);
  if (userRole) {
    return hasMinimumRole(user, requiredRole);
  }
  
  // Otherwise check their permissions with third-party providers
  const hasAccess = await checkAdminPermissions(user);
  if (hasAccess) {
    // After checking permissions, verify the assigned role meets the minimum required
    return hasMinimumRole(user, requiredRole);
  }
  
  return false;
};

/**
 * Get the user's admin role, if any
 */
export const getUserAdminRole = (user: User | null): AdminRole | null => {
  if (!user) return null;
  
  const metadata = user.publicMetadata;
  if (!metadata || !metadata.role) return null;
  
  // Check if the role is a valid admin role
  const role = metadata.role as string;
  if (['super_admin', 'admin', 'collaborator'].includes(role)) {
    return role as AdminRole;
  }
  
  return null;
};

/**
 * Check if the user is a Super Admin
 */
export const isSuperAdmin = (user: User | null): boolean => {
  return getUserAdminRole(user) === 'super_admin';
};

/**
 * Check if the user has at least the specified role level
 * @param user The user to check
 * @param minimumRole The minimum role required ('super_admin', 'admin', or 'collaborator')
 */
export const hasMinimumRole = (user: User | null, minimumRole: AdminRole): boolean => {
  const userRole = getUserAdminRole(user);
  if (!userRole) return false;
  
  const roleHierarchy: Record<AdminRole, number> = {
    'super_admin': 3,
    'admin': 2,
    'collaborator': 1
  };
  
  return roleHierarchy[userRole] >= roleHierarchy[minimumRole];
};

/**
 * Role assignment must be executed server-side via Clerk Backend API.
 * Fails closed in client code.
 */
export const assignUserRole = async (_user: User, _role: AdminRole, _assignedBy: User): Promise<boolean> => {
  console.warn("assignUserRole cannot run client-side; assign roles via Clerk Backend API.");
  return false;
};

/**
 * Generate a cryptographically random invite token (must be stored and verified server-side).
 */
export const generateInviteCode = async (_role: AdminRole, _email: string, _expiresInDays = 7): Promise<string> => {
  const bytes = new Uint8Array(24);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
};

/**
 * Verify an invite code.
 * Fails closed client-side: invite codes must be verified against server-side storage
 * bound to email, expiry, and single-use status.
 */
export const verifyInviteCode = async (_code: string, _email: string): Promise<AdminRole | null> => {
  return null;
};
