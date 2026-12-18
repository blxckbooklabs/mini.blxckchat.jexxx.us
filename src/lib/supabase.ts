import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { createMockSupabaseClient } from "../services/mocks/mockSupabase";
import axios from "axios";
import OpenAI from "openai";

declare global {
  interface Window {
    Clerk?: { session?: { getToken: (opts?: { template?: string }) => Promise<string | null> } };
  }
}

async function getSupabaseClerkToken(): Promise<string | null> {
  if (typeof window === "undefined") return null;
  const session = window.Clerk?.session;
  if (!session) return null;
  try {
    return (await session.getToken({ template: "supabase" })) ?? (await session.getToken()) ?? null;
  } catch {
    return (await session.getToken().catch(() => null)) ?? null;
  }
}

// Environment variables
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const openaiApiKey = process.env.NEXT_PUBLIC_OPENAI_API_KEY || '';
const mlApiKey = process.env.NEXT_PUBLIC_ML_API_KEY || '';
const mlApiEndpoint = process.env.NEXT_PUBLIC_ML_API_ENDPOINT || '';

// Environment detection
const isDevelopment = process.env.NODE_ENV !== 'production';
const shouldUseMockClient = isDevelopment &&
  (process.env.NEXT_PUBLIC_USE_MOCK_SUPABASE === "true" || !supabaseUrl || !supabaseAnonKey);

// Validate production environment
if (!isDevelopment && (!supabaseUrl || !supabaseAnonKey)) {
  console.error("CRITICAL: Missing Supabase environment variables in production");
  // Do not throw here, as it crashes the entire app before any UI can render.
  // We will let createSupabaseClient fail gracefully or use a fallback.
}

/**
 * Create and configure the Supabase client for the `api` schema (BLXCKBOOK vault tables).
 * This function centralizes all Supabase client creation logic for the api schema.
 */
const createApiSupabaseClient = (): SupabaseClient => {
  if (shouldUseMockClient) {
    console.warn("Using mock Supabase client for development");
    return createMockSupabaseClient() as unknown as SupabaseClient;
  } else if (!supabaseUrl || !supabaseAnonKey) {
    console.error("Cannot create Supabase client: Missing Keys.");
    // Return a dummy object or mock to satisfy type safety without crashing immediately,
    // or force mock fallback if critical. For now, let's fallback to mock to keep UI alive.
    return createMockSupabaseClient() as unknown as SupabaseClient;
  } else {
    console.log("Using real Supabase client");
    return createClient(supabaseUrl, supabaseAnonKey, {
      db: {
        schema: 'api'
      },
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
      realtime: {
        params: {
          eventsPerSecond: 10,
        }
      },
      // Passes the signed-in Clerk user's session token to Supabase's RLS
      // policies (get_clerk_user_id() reads it via request.jwt.claims).
      // Client is a module-level singleton created outside React, so this
      // reads Clerk's window-attached instance rather than a hook.
      accessToken: getSupabaseClerkToken,
    }) as unknown as SupabaseClient;
  }
};

/**
 * Create and configure the Supabase client for the `public` schema (NXT tables: vessels, contact_events, etc.).
 * Mirrors CLI's dual-schema pattern for ecosystem-wide consistency.
 */
const createNxtSupabaseClient = (): SupabaseClient => {
  if (shouldUseMockClient) {
    console.warn("Using mock Supabase client for NXT (development)");
    return createMockSupabaseClient() as unknown as SupabaseClient;
  } else if (!supabaseUrl || !supabaseAnonKey) {
    console.error("Cannot create NXT Supabase client: Missing Keys.");
    return createMockSupabaseClient() as unknown as SupabaseClient;
  } else {
    console.log("Using real Supabase client (public schema)");
    return createClient(supabaseUrl, supabaseAnonKey, {
      db: {
        schema: 'public'
      },
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
      realtime: {
        params: {
          eventsPerSecond: 10,
        }
      },
      accessToken: getSupabaseClerkToken,
    }) as unknown as SupabaseClient;
  }
};

// Create the Supabase client instances (dual-schema pattern matching CLI's createEcosystemClient())
export const supabase = createApiSupabaseClient();
export const supabaseNxt = createNxtSupabaseClient();

/**
 * Return both schema-specific clients at once for ecosystem-wide operations.
 * Mirrors CLI's createEcosystemClient() for parity.
 */
export function createDualSchemaClients(): {
  api: SupabaseClient;
  nxt: SupabaseClient;
} {
  return {
    api: supabase,
    nxt: supabaseNxt,
  };
}

/**
 * Create an OpenAI client for embeddings and completions
 */
export const openai = openaiApiKey
  ? new OpenAI({ apiKey: openaiApiKey })
  : null;

/**
 * Generate an embedding using OpenAI
 * @param text The text to embed
 * @returns The embedding vector
 */
export async function generateEmbedding(text: string): Promise<number[] | null> {
  if (!openai) {
    console.warn("OpenAI client not initialized, embeddings unavailable");
    return null;
  }

  try {
    const response = await openai.embeddings.create({
      model: "text-embedding-3-small",
      input: text,
    });

    return response.data[0].embedding;
  } catch (error) {
    console.error("Error generating embedding:", error);
    return null;
  }
}

/**
 * Store content embedding in Supabase Vector store
 */
export async function storeEmbedding(
  contentId: string,
  contentType: string,
  textContent: string,
  userId?: string
): Promise<boolean> {
  try {
    // Generate the embedding
    const embedding = await generateEmbedding(textContent);
    if (!embedding) return false;

    // Store in Supabase Vector
    const { error } = await supabase.from("content_embeddings").insert({
      content_id: contentId,
      content_type: contentType,
      text_content: textContent,
      user_id: userId,
      embedding
    });

    if (error) {
      console.error("Error storing embedding:", error);
      return false;
    }

    return true;
  } catch (error) {
    console.error("Failed to store embedding:", error);
    return false;
  }
}

/**
 * Search for similar content using vector similarity
 */
export async function searchSimilarContent(
  query: string,
  contentTypes: string[] = [],
  userId?: string,
  limit: number = 5
): Promise<any[]> {
  try {
    // Generate embedding for the query
    const embedding = await generateEmbedding(query);
    if (!embedding) return [];

    // Build the Supabase query
    let vectorQuery = supabase
      .rpc("match_content_embeddings", {
        query_embedding: embedding,
        match_threshold: 0.7,
        match_count: limit
      });

    // Add filters if provided
    if (contentTypes.length > 0) {
      vectorQuery = vectorQuery.in("content_type", contentTypes);
    }

    if (userId) {
      vectorQuery = vectorQuery.eq("user_id", userId);
    }

    // Execute the query
    const { data, error } = await vectorQuery;

    if (error) {
      console.error("Error searching vector store:", error);
      return [];
    }

    return data || [];
  } catch (error) {
    console.error("Failed to search similar content:", error);
    return [];
  }
}

// ML client for compatibility with existing code
export const createMLClient = ({
  apiKey = mlApiKey,
  endpoint = mlApiEndpoint,
}: {
  apiKey?: string;
  endpoint?: string;
} = {}) => {
  return axios.create({
    baseURL: endpoint || "",
    headers: {
      Authorization: `Bearer ${apiKey || ""}`,
      "Content-Type": "application/json",
    },
  });
};

// Create and export ML client instance
export const mlClient = createMLClient();

// Extend Supabase client with ML capabilities using Supabase Vector
export const supabaseWithML = {
  ...supabase,
  getRecommendations: async (userId: string) => {
    try {
      // Use Supabase RPC to call the SQL function for recommendations
      const result = await (supabase.rpc("get_recommendations", {
        user_id_param: userId,
        limit_param: 10
      }) as unknown as Promise<{ data: any; error: any }>);

      const { data, error } = result;
      if (error) throw error;
      return data;
    } catch (error) {
      console.error("Error fetching recommendations:", error);
      return [];
    }
  },
};

export const getChurnPrediction = async (
  userId: string,
): Promise<string | null> => {
  try {
    const result = await (supabase.rpc("predict_churn", {
      user_id: userId,
    }) as unknown as Promise<{ data: string | null; error: any }>);
    const { data, error } = result;
    if (error || !data) {
      console.error("Error fetching churn prediction:", error);
      return null;
    }
    return data;
  } catch (err) {
    console.error("Unexpected error:", err);
    return null;
  }
};

export const getEngagementScore = async (
  userId: string,
): Promise<number | null> => {
  try {
    const result = await (supabase.rpc("get_engagement_score", {
      user_id: userId,
    }) as unknown as Promise<{ data: number | null; error: any }>);
    const { data, error } = result;
    if (error || !data) {
      console.error("Error fetching engagement score:", error);
      return null;
    }
    return data;
  } catch (err) {
    console.error("Unexpected error:", err);
    return null;
  }
};

export const fetchFeedbackInsights = async (): Promise<string[]> => {
  const response = await supabase.from("feedback").select("insight");
  if ("data" in response && "error" in response) {
    if (response.error) {
      console.error("Error fetching feedback insights:", response.error);
      return [];
    }
    return response.data.map((item: { insight: string }) => item.insight);
  }
  console.error("Unexpected response format:", response);
  return [];
};

export const fetchAnalyticsData = async (): Promise<any[]> => {
  const response = await supabase.from("analytics").select("*");
  if ("data" in response && "error" in response) {
    if (response.error) {
      console.error("Error fetching analytics data:", response.error);
      return [];
    }
    return response.data;
  }
  console.error("Unexpected response format:", response);
  return [];
};
