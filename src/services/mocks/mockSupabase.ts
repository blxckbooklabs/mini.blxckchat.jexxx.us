// This file provides mock implementations of Supabase functionality
// for development when the actual Supabase backend is unavailable

// Mock data
const mockUsers = [
  {
    id: "1",
    name: "John Doe",
    email: "john@example.com",
    created_at: "2023-01-01T00:00:00Z",
  },
  {
    id: "2",
    name: "Jane Smith",
    email: "jane@example.com",
    created_at: "2023-01-02T00:00:00Z",
  },
];

const mockContacts = [
  {
    id: "1",
    user_id: "1",
    name: "Alice Johnson",
    email: "alice@example.com",
    phone: "555-1234",
    notes: "Met at conference",
    created_at: "2023-02-01T00:00:00Z",
  },
  {
    id: "2",
    user_id: "1",
    name: "Bob Williams",
    email: "bob@example.com",
    phone: "555-5678",
    notes: "College friend",
    created_at: "2023-02-15T00:00:00Z",
  },
  {
    id: "3",
    user_id: "1",
    name: "Carol Davis",
    email: "carol@example.com",
    phone: "555-9012",
    notes: "Work colleague",
    created_at: "2023-03-01T00:00:00Z",
  },
];

const mockJournalEntries = [
  {
    id: "1",
    user_id: "1",
    title: "First Entry",
    content: "This is my first journal entry.",
    created_at: "2023-01-15T10:00:00Z",
  },
  {
    id: "2",
    user_id: "1",
    title: "Meeting Notes",
    content: "Had a productive meeting with the team.",
    created_at: "2023-02-10T14:30:00Z",
  },
  {
    id: "3",
    user_id: "1",
    title: "Project Ideas",
    content: "Brainstorming session for new features.",
    created_at: "2023-03-05T09:15:00Z",
  },
];

const mockAnalyticsData = {
  daily: Array.from({ length: 30 }, (_, i) => ({
    date: new Date(Date.now() - (29 - i) * 24 * 60 * 60 * 1000)
      .toISOString()
      .split("T")[0],
    contacts: Math.floor(Math.random() * 10),
    entries: Math.floor(Math.random() * 15),
  })),
  monthly: Array.from({ length: 12 }, (_, i) => ({
    month: new Date(2023, i, 1).toLocaleString("default", { month: "short" }),
    contacts: Math.floor(Math.random() * 30 + 10),
    entries: Math.floor(Math.random() * 45 + 15),
  })),
};

// Mock implementation of Supabase client
class MockSupabaseClient {
  auth = {
    getUser: async () => ({ data: { user: mockUsers[0] }, error: null }),
    signIn: async () => ({ data: { user: mockUsers[0] }, error: null }),
    signOut: async () => ({ error: null }),
    onAuthStateChange: (callback: any) => {
      // Simulate an authenticated session
      setTimeout(() => callback("SIGNED_IN", { user: mockUsers[0] }), 100);
      return { data: { subscription: { unsubscribe: () => {} } } };
    },
  };

  from(table: string) {
    return {
      select: () => this._getQueryBuilder(table),
      insert: (data: any) => this._handleInsert(data),
      update: () => this._handleUpdate(),
      delete: () => this._handleDelete(),
      upsert: (data: any) => this._handleUpsert(data),
    };
  }

  _getQueryBuilder(table: string) {
    return {
      eq: (_column: string, _value: any) => this._getFilteredData(table),
      order: (_column: string, _options: any) => this._getFilteredData(table),
      limit: (_limit: number) => this._getFilteredData(table),
    };
  }

  _getFilteredData(table: string) {
    return {
      then: (callback: Function) => {
        switch (table) {
          case "contacts":
            return Promise.resolve(
              callback({ data: mockContacts, error: null }),
            );
          case "journal_entries":
            return Promise.resolve(
              callback({ data: mockJournalEntries, error: null }),
            );
          case "analytics":
            return Promise.resolve(
              callback({ data: mockAnalyticsData, error: null }),
            );
          default:
            return Promise.resolve(callback({ data: [], error: null }));
        }
      },
    };
  }

  _handleInsert(data: any) {
    return {
      then: (callback: Function) => {
        const newId = Math.random().toString(36).substring(2, 11);
        const newItem = {
          ...data,
          id: newId,
          created_at: new Date().toISOString(),
        };

        // In a real implementation, we would add the item to our mock data
        // For now, we just return the new item
        return Promise.resolve(callback({ data: newItem, error: null }));
      },
    };
  }

  _handleUpsert(data: any) {
    return {
      then: (callback: Function) => {
        const newId = data.id || Math.random().toString(36).substring(2, 11);
        const newItem = {
          ...data,
          id: newId,
          updated_at: new Date().toISOString(),
        };

        // In a real implementation, we would upsert the item in our mock data
        // For now, we just return the new/updated item
        return Promise.resolve(callback({ data: newItem, error: null }));
      },
    };
  }

  _handleUpdate() {
    return {
      eq: (_column: string, _value: any) => ({
        then: (callback: Function) => {
          return Promise.resolve(callback({ data: {}, error: null }));
        },
      }),
    };
  }

  _handleDelete() {
    return {
      eq: (_column: string, _value: any) => ({
        then: (callback: Function) => {
          return Promise.resolve(callback({ data: {}, error: null }));
        },
      }),
    };
  }

  // Add methods for analytics
  rpc(functionName: string, params: any) {
    if (functionName === "get_analytics") {
      return {
        then: (callback: Function) => {
          return Promise.resolve(
            callback({
              data:
                params.period === "daily"
                  ? mockAnalyticsData.daily
                  : mockAnalyticsData.monthly,
              error: null,
            }),
          );
        },
      };
    }
    return {
      then: (callback: Function) => {
        return Promise.resolve(callback({ data: null, error: null }));
      },
    };
  }
}

// Export a mock Supabase client
export const createMockSupabaseClient = () => {
  return new MockSupabaseClient();
};
