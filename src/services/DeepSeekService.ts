// src/services/DeepSeekService.ts
import { GoogleAuth } from 'google-auth-library';
import axios, { AxiosInstance } from 'axios';

export interface DeepSeekMessage {
  role: 'system' | 'user' | 'assistant';
  content: Array<{
    type: 'text';
    text: string;
  }>;
}

export interface DeepSeekRequest {
  model: string;
  stream: boolean;
  max_tokens: number;
  temperature: number;
  top_p: number;
  messages: DeepSeekMessage[];
}

export interface DeepSeekResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: Array<{
    index: number;
    message: {
      role: string;
      content: string;
    };
    finish_reason: string;
  }>;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

export interface DeepSeekStreamChunk {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: Array<{
    index: number;
    delta: {
      content?: string;
    };
    finish_reason: string | null;
  }>;
}

export class DeepSeekService {
  private static instance: DeepSeekService;
  private auth: GoogleAuth;
  private axiosInstance: AxiosInstance;
  private endpoint: string = 'aiplatform.googleapis.com';
  private region: string = 'global';
  private projectId: string | null = null;
  private accessToken: string | null = null;
  private tokenExpiry: number | null = null;

  private constructor() {
    this.auth = new GoogleAuth({
      scopes: ['https://www.googleapis.com/auth/cloud-platform'],
    });

    this.axiosInstance = axios.create({
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  }

  static getInstance(): DeepSeekService {
    if (!DeepSeekService.instance) {
      DeepSeekService.instance = new DeepSeekService();
    }
    return DeepSeekService.instance;
  }

  async initialize(projectId: string, region: string = 'global'): Promise<void> {
    this.projectId = projectId;
    this.region = region;
    await this.refreshToken();
  }

  private async refreshToken(): Promise<void> {
    try {
      const client = await this.auth.getClient();
      const tokenResponse = await client.getAccessToken();

      // Ensure token is not undefined
      if (!tokenResponse.token) {
        throw new Error('No access token returned from Google Auth');
      }

      this.accessToken = tokenResponse.token;
      this.tokenExpiry = Date.now() + 3500000; // Tokens typically expire in 1 hour (3500 seconds)
    } catch (error) {
      console.error('Failed to refresh access token:', error);

      // Type-safe error handling
      if (error instanceof Error) {
        throw new Error(`Authentication failed: ${error.message}`);
      } else {
        throw new Error('Authentication failed: Unknown error');
      }
    }
  }

  private async ensureValidToken(): Promise<void> {
    // Refresh token if it's expired or about to expire (within 5 minutes)
    const expiryBuffer = 5 * 60 * 1000; // 5 minutes in milliseconds
    if (!this.accessToken || !this.tokenExpiry || Date.now() >= this.tokenExpiry - expiryBuffer) {
      await this.refreshToken();
    }
  }

  async generateContent(
    prompt: string,
    systemInstruction: string = '',
    options: {
      model?: string;
      maxTokens?: number;
      temperature?: number;
      topP?: number;
      stream?: boolean;
    } = {}
  ): Promise<DeepSeekResponse> {
    if (!this.projectId) {
      throw new Error('DeepSeekService not initialized. Call initialize() first.');
    }

    await this.ensureValidToken();

    const {
      model = 'deepseek-ai/deepseek-v3.2-maas',
      maxTokens = 8192,
      temperature = 0.6,
      topP = 0.95,
      stream = false,
    } = options;

    const messages: DeepSeekMessage[] = [];

    if (systemInstruction) {
      messages.push({
        role: 'system',
        content: [{ type: 'text', text: systemInstruction }],
      });
    }

    messages.push({
      role: 'user',
      content: [{ type: 'text', text: prompt }],
    });

    const requestBody: DeepSeekRequest = {
      model,
      stream,
      max_tokens: maxTokens,
      temperature,
      top_p: topP,
      messages,
    };

    const url = `https://${this.endpoint}/v1beta1/projects/${this.projectId}/locations/${this.region}/endpoints/openapi/chat/completions`;

    try {
      const response = await this.axiosInstance.post(url, requestBody, {
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
        },
      });

      return response.data;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        console.error('DeepSeek API error:', error.response?.data || error.message);

        // Extract error message safely
        const errorMessage =
          error.response?.data?.error?.message || error.response?.data?.error || error.message;

        throw new Error(`DeepSeek API error: ${errorMessage}`);
      }

      // Handle non-Axios errors
      if (error instanceof Error) {
        throw new Error(`DeepSeek service error: ${error.message}`);
      }

      throw new Error('DeepSeek service error: Unknown error');
    }
  }

  async generateContentStream(
    prompt: string,
    systemInstruction: string = '',
    options: {
      model?: string;
      maxTokens?: number;
      temperature?: number;
      topP?: number;
    } = {},
    onChunk: (chunk: string, isComplete: boolean) => void
  ): Promise<void> {
    if (!this.projectId) {
      throw new Error('DeepSeekService not initialized. Call initialize() first.');
    }

    await this.ensureValidToken();

    const {
      model = 'deepseek-ai/deepseek-v3.2-maas',
      maxTokens = 8192,
      temperature = 0.6,
      topP = 0.95,
    } = options;

    const messages: DeepSeekMessage[] = [];

    if (systemInstruction) {
      messages.push({
        role: 'system',
        content: [{ type: 'text', text: systemInstruction }],
      });
    }

    messages.push({
      role: 'user',
      content: [{ type: 'text', text: prompt }],
    });

    const requestBody: DeepSeekRequest = {
      model,
      stream: true,
      max_tokens: maxTokens,
      temperature,
      top_p: topP,
      messages,
    };

    const url = `https://${this.endpoint}/v1beta1/projects/${this.projectId}/locations/${this.region}/endpoints/openapi/chat/completions`;

    try {
      const response = await this.axiosInstance.post(url, requestBody, {
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
        },
        responseType: 'stream',
      });

      let buffer = '';
      let isComplete = false;

      response.data.on('data', (chunk: Buffer) => {
        buffer += chunk.toString();
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.trim() === '') continue;

          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            if (data === '[DONE]') {
              isComplete = true;
              onChunk('', true);
              return;
            }

            try {
              const parsed: DeepSeekStreamChunk = JSON.parse(data);
              if (parsed.choices?.[0]?.delta?.content) {
                onChunk(parsed.choices[0].delta.content, false);
              }
            } catch (error) {
              console.warn('Failed to parse stream chunk:', error);
            }
          }
        }
      });

      response.data.on('end', () => {
        if (!isComplete) {
          // Try to process any remaining data in buffer
          if (buffer.trim()) {
            try {
              const parsed = JSON.parse(buffer);
              if (parsed.choices?.[0]?.message?.content) {
                onChunk(parsed.choices[0].message.content, true);
              }
            } catch (error) {
              // Ignore parse errors
              console.warn('Failed to parse final chunk:', error);
            }
          }
          onChunk('', true);
        }
      });

      response.data.on('error', (error: Error) => {
        console.error('Stream error:', error);
        onChunk('', true);
      });
    } catch (error) {
      console.error('DeepSeek stream setup error:', error);
      onChunk('', true);

      if (error instanceof Error) {
        throw new Error(`Stream setup failed: ${error.message}`);
      }
      throw new Error('Stream setup failed: Unknown error');
    }
  }

  async testConnection(): Promise<boolean> {
    try {
      await this.ensureValidToken();

      // Test with a minimal request
      const testResponse = await this.generateContent(
        'Test connection',
        'You are a helpful assistant.',
        {
          maxTokens: 10,
          temperature: 0,
        }
      );

      return !!testResponse && !!testResponse.choices && testResponse.choices.length > 0;
    } catch (error) {
      console.error('Connection test failed:', error);
      return false;
    }
  }

  getProjectId(): string | null {
    return this.projectId;
  }

  getRegion(): string {
    return this.region;
  }

  getAccessToken(): string | null {
    return this.accessToken;
  }

  isInitialized(): boolean {
    return !!this.projectId && !!this.accessToken;
  }

  async validateProjectAccess(): Promise<boolean> {
    if (!this.isInitialized()) {
      return false;
    }

    try {
      await this.generateContent('Ping', 'Respond with "PONG"', {
        maxTokens: 10,
        temperature: 0,
      });
      return true;
    } catch (error) {
      console.error('Project access validation failed:', error);
      return false;
    }
  }

  // Helper method to get service info
  getServiceInfo(): {
    projectId: string | null;
    region: string;
    endpoint: string;
    isAuthenticated: boolean;
  } {
    return {
      projectId: this.projectId,
      region: this.region,
      endpoint: this.endpoint,
      isAuthenticated: !!this.accessToken,
    };
  }

  // Method to clear authentication state
  clearAuth(): void {
    this.accessToken = null;
    this.tokenExpiry = null;
    this.projectId = null;
  }

  // Method to estimate token count (rough approximation)
  estimateTokenCount(text: string): number {
    // Rough estimate: 1 token ≈ 4 characters for English text
    // This is a simple approximation, actual tokenization is more complex
    return Math.ceil(text.length / 4);
  }

  // Method to split prompt if it's too long
  splitPromptIfNeeded(prompt: string, maxTokens: number = 8000): string[] {
    const estimatedTokens = this.estimateTokenCount(prompt);

    if (estimatedTokens <= maxTokens) {
      return [prompt];
    }

    // Simple splitting by sentences (for demonstration)
    // In production, use a proper tokenizer
    const sentences = prompt.split(/[.!?]+/).filter(s => s.trim().length > 0);
    const chunks: string[] = [];
    let currentChunk = '';
    let currentTokenCount = 0;

    for (const sentence of sentences) {
      const sentenceTokens = this.estimateTokenCount(sentence);

      if (currentTokenCount + sentenceTokens > maxTokens && currentChunk) {
        chunks.push(currentChunk.trim());
        currentChunk = sentence;
        currentTokenCount = sentenceTokens;
      } else {
        currentChunk += (currentChunk ? ' ' : '') + sentence;
        currentTokenCount += sentenceTokens;
      }
    }

    if (currentChunk.trim()) {
      chunks.push(currentChunk.trim());
    }

    return chunks;
  }
}
