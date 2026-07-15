import type { UserResource as User, ExternalAccountResource as ExternalAccount } from "@clerk/types";

export type AuthProvider = 'github' | 'google' | 'notion';
export type AdminRole = 'super_admin' | 'admin' | 'collaborator';

/**
 * Checks if the user has admin permissions via any supported provider 
 * and determines their appropriate role level
 */
export const checkAdminPermissions = async (user: User | null): Promise<boolean> => {
  if (!user) return false;
  
  // First check if user already has a role in metadata
  const metadata = user.publicMetadata;
  if (metadata && metadata.role && ['super_admin', 'admin', 'collaborator'].includes(metadata.role as string)) {
    return true;
  }
  
  let adminRole: AdminRole = 'collaborator'; // Default role for new admins
  
  // Check GitHub organization membership (primary authentication method)
  if (await hasGitHubAdminAccess(user)) {
    adminRole = 'admin'; // Default GitHub org members to admin role
    
    // Super admins can be configured via environment variable
    const superAdminEmails = process.env.NEXT_PUBLIC_SUPER_ADMIN_EMAILS?.split(',') || [];
    if (user.primaryEmailAddress && superAdminEmails.includes(user.primaryEmailAddress.emailAddress)) {
      adminRole = 'super_admin';
    }
    
    // Update user metadata to cache admin status
    try {
      await user.update({
        publicMetadata: {
          ...metadata,
          role: adminRole,
          adminProvider: 'github',
          roleAssignedAt: new Date().toISOString()
        }
      } as any);
      return true;
    } catch (error) {
      console.error("Failed to update user metadata:", error);
      return true; // Still return true as they have GitHub access
    }
  }
  
  // Check Google Workspace domain
  if (await hasGoogleWorkspaceAccess(user)) {
    // Google Workspace users start as collaborators by default
    try {
      await user.update({
        publicMetadata: {
          ...metadata,
          role: 'collaborator',
          adminProvider: 'google',
          roleAssignedAt: new Date().toISOString()
        }
      } as any);
      return true;
    } catch (error) {
      console.error("Failed to update user metadata:", error);
      return true;
    }
  }

  // Check Notion teamspace access
  if (await hasNotionAccess(user)) {
    // Notion teamspace members start as collaborators by default
    try {
      await user.update({
        publicMetadata: {
          ...metadata,
          role: 'collaborator',
          adminProvider: 'notion',
          roleAssignedAt: new Date().toISOString()
        }
      } as any);
      return true;
    } catch (error) {
      console.error("Failed to update user metadata:", error);
      return true;
    }
  }
  
  return false;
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
 * Set a user's admin role
 * @param user The user to update
 * @param role The role to assign
 * @param assignedBy The user who assigned the role (for audit purposes)
 */
export const assignUserRole = async (user: User, role: AdminRole, assignedBy: User): Promise<boolean> => {
  try {
    // Only super_admins can assign admin or super_admin roles
    if ((role === 'admin' || role === 'super_admin') && !isSuperAdmin(assignedBy)) {
      return false;
    }
    
    // Update the user's metadata with the new role
    await user.update({
      publicMetadata: {
        ...user.publicMetadata,
        role,
        roleAssignedAt: new Date().toISOString(),
        roleAssignedBy: assignedBy.id
      }
    } as any);
    
    return true;
  } catch (error) {
    console.error("Error assigning role:", error);
    return false;
  }
};

/**
 * Generate a secure invite code for new admin users
 * @param role The role to assign to the user
 * @param email The email the invite is for (for storage/auditing)
 * @param expiresInDays Number of days until the invite expires
 */
export const generateInviteCode = async (role: AdminRole, email: string, expiresInDays = 7): Promise<string> => {
  // Generate a random invite code
  const code = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
  
  // In a real implementation, you would store this code in a database with:
  // - The target role
  // - The email it was generated for
  // - Expiry date
  // - Created by user ID
  
  console.log(`Generated invite code for ${email} with role ${role}, expires in ${expiresInDays} days`);
  
  // For now, we'll just return the code as a placeholder
  return `${role}-${code}`;
};

/**
 * Verify an invite code
 * @param code The invite code to verify
 * @param email The email of the user attempting to use the code
 */
export const verifyInviteCode = async (code: string, email: string): Promise<AdminRole | null> => {
  // In a real implementation, you would:
  // 1. Look up the code in your database
  // 2. Verify it's for the correct email
  // 3. Check it hasn't expired
  // 4. Check it hasn't been used already
  
  console.log(`Verifying invite code for email: ${email}`);
  
  // For demonstration purposes, we're using a simple format check
  if (code.startsWith('super_admin-')) return 'super_admin';
  if (code.startsWith('admin-')) return 'admin';
  if (code.startsWith('collaborator-')) return 'collaborator';
  
  return null;
};
