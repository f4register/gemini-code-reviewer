// src/services/GeminiService.ts
import * as vscode from 'vscode';
import {
  GoogleGenerativeAI,
  HarmCategory,
  HarmBlockThreshold,
  GenerativeModel,
} from '@google/generative-ai';
import { AuthService } from './AuthService';

export interface GeminiRequest {
  prompt: string;
  systemInstruction?: string;
  context?: any;
  maxTokens?: number;
  temperature?: number;
}

export interface GeminiResponse {
  text: string;
  usage: {
    promptTokens: number;
    candidatesTokens: number;
    totalTokens: number;
  };
  safetyRatings: Array<{
    category: string;
    probability: string;
  }>;
}

export interface AnalysisRequest {
  filePath: string;
  content: string;
  language: string;
  context?: any;
  agentName: string;
}

export class GeminiService {
  private static instance: GeminiService;
  private genAI: GoogleGenerativeAI | null = null;
  private model: GenerativeModel | null = null;
  private authService: AuthService;
  private isInitialized: boolean = false;
  private requestQueue: Array<{
    request: GeminiRequest;
    resolve: (value: GeminiResponse) => void;
    reject: (reason: any) => void;
  }> = [];
  private isProcessingQueue: boolean = false;
  private rateLimitDelay: number = 1000; // 1 second between requests
  private concurrencyLimit: number = 3;
  private activeRequests: number = 0;

  private constructor(context: vscode.ExtensionContext) {
    this.authService = AuthService.getInstance(context);
  }

  static getInstance(context?: vscode.ExtensionContext): GeminiService {
    if (!GeminiService.instance && context) {
      GeminiService.instance = new GeminiService(context);
    }
    return GeminiService.instance;
  }

  async initialize(): Promise<boolean> {
    if (this.isInitialized) {
      return true;
    }

    try {
      // Get API key from auth service
      const apiKey = await this.authService.getAccessToken();

      if (!apiKey) {
        vscode.window.showErrorMessage(
          'Gemini API key not configured. Please set your API key in settings.'
        );
        return false;
      }

      // Initialize the Google Generative AI client
      this.genAI = new GoogleGenerativeAI(apiKey);

      // Get model configuration
      const modelName = this.authService.getModelName();
      const modelConfig = this.authService.getModelConfig();

      // Initialize the model
      this.model = this.genAI.getGenerativeModel({
        model: modelName,
        generationConfig: {
          temperature: modelConfig.temperature,
          topP: 0.95,
          topK: 40,
          maxOutputTokens: modelConfig.maxOutputTokens,
        },
        safetySettings: [
          {
            category: HarmCategory.HARM_CATEGORY_HARASSMENT,
            threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
          },
          {
            category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
            threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
          },
          {
            category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
            threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
          },
          {
            category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
            threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
          },
        ],
        systemInstruction:
          'You are an expert code reviewer assistant. Provide helpful, accurate, and constructive feedback on code quality, security, performance, and best practices.',
      });

      this.isInitialized = true;
      vscode.window.setStatusBarMessage('Gemini service initialized', 3000);
      return true;
    } catch (error: any) {
      vscode.window.showErrorMessage(`Failed to initialize Gemini service: ${error.message}`);
      console.error('Gemini service initialization error:', error);
      return false;
    }
  }

  async generateContent(request: GeminiRequest): Promise<GeminiResponse> {
    if (!this.isInitialized || !this.model) {
      throw new Error('Gemini service not initialized. Call initialize() first.');
    }

    return new Promise<GeminiResponse>((resolve, reject) => {
      this.requestQueue.push({ request, resolve, reject });
      this.processQueue();
    });
  }

  private async processQueue(): Promise<void> {
    if (
      this.isProcessingQueue ||
      this.requestQueue.length === 0 ||
      this.activeRequests >= this.concurrencyLimit
    ) {
      return;
    }

    this.isProcessingQueue = true;

    while (this.requestQueue.length > 0 && this.activeRequests < this.concurrencyLimit) {
      const { request, resolve, reject } = this.requestQueue.shift()!;
      this.activeRequests++;

      try {
        const response = await this.executeRequest(request);
        resolve(response);
      } catch (error) {
        reject(error);
      } finally {
        this.activeRequests--;

        // Rate limiting delay
        await new Promise(r => setTimeout(r, this.rateLimitDelay));
      }
    }

    this.isProcessingQueue = false;

    // Check if we need to process more
    if (this.requestQueue.length > 0 && this.activeRequests < this.concurrencyLimit) {
      setTimeout(() => this.processQueue(), 0);
    }
  }

  private async executeRequest(request: GeminiRequest): Promise<GeminiResponse> {
    if (!this.model) {
      throw new Error('Model not initialized');
    }

    try {
      const startTime = Date.now();

      // Prepare the chat session
      const chat = this.model.startChat({
        history: request.context?.history || [],
        generationConfig: {
          maxOutputTokens: request.maxTokens || 2048,
          temperature: request.temperature || 0.2,
        },
      });

      // Send the message
      const result = await chat.sendMessage(request.prompt);
      const response = await result.response;

      const endTime = Date.now();
      const duration = endTime - startTime;

      // Extract usage information
      const usage = response.usageMetadata || {
        promptTokenCount: 0,
        candidatesTokenCount: 0,
        totalTokenCount: 0,
      };

      // Extract safety ratings
      const safetyRatings = response.candidates?.[0]?.safetyRatings || [];

      // Log the request for debugging
      if (this.getConfig<boolean>('verboseLogging')) {
        console.log('Gemini API Request:', {
          duration,
          promptLength: request.prompt.length,
          responseLength: response.text().length,
          usage,
        });
      }

      return {
        text: response.text(),
        usage: {
          promptTokens: usage.promptTokenCount || 0,
          candidatesTokens: usage.candidatesTokenCount || 0,
          totalTokens: usage.totalTokenCount || 0,
        },
        safetyRatings: safetyRatings.map((rating: any) => ({
          category: rating.category || 'unknown',
          probability: rating.probability || 'UNKNOWN',
        })),
      };
    } catch (error: any) {
      console.error('Gemini API error:', error);

      // Handle specific error cases
      if (error.message?.includes('API key')) {
        throw new Error('Invalid API key. Please check your Gemini API key in settings.');
      } else if (error.message?.includes('quota')) {
        throw new Error('API quota exceeded. Please check your Google Cloud quota.');
      } else if (error.message?.includes('safety')) {
        throw new Error('Content blocked by safety filters. Try rephrasing your request.');
      } else if (error.message?.includes('model')) {
        throw new Error('Model not available. Please check your model configuration.');
      }

      throw new Error(`Gemini API request failed: ${error.message}`);
    }
  }

  async analyzeCode(request: AnalysisRequest): Promise<string> {
    const prompt = this.buildAnalysisPrompt(request);

    const geminiRequest: GeminiRequest = {
      prompt,
      systemInstruction: this.getSystemInstructionForAgent(request.agentName),
      context: request.context,
      maxTokens: this.getConfig<number>('maxTokens') || 2048,
      temperature: this.getConfig<number>('temperature') || 0.2,
    };

    const response = await this.generateContent(geminiRequest);
    return response.text;
  }

  private buildAnalysisPrompt(request: AnalysisRequest): string {
    const { filePath, content, language, context, agentName } = request;

    let prompt = `As a ${agentName} expert, analyze the following code:\n\n`;
    prompt += `File: ${filePath}\n`;
    prompt += `Language: ${language}\n\n`;

    if (context) {
      prompt += `Context: ${JSON.stringify(context, null, 2)}\n\n`;
    }

    prompt += `Code:\n\`\`\`${language}\n${content}\n\`\`\`\n\n`;

    switch (agentName.toLowerCase()) {
      case 'codequality':
        prompt += 'Please analyze this code for quality issues, including:\n';
        prompt += '- Code smells and anti-patterns\n';
        prompt += '- SOLID principles violations\n';
        prompt += '- Maintainability issues\n';
        prompt += '- Readability concerns\n';
        prompt += '- Best practices violations\n';
        break;

      case 'security':
        prompt += 'Please analyze this code for security issues, including:\n';
        prompt += '- OWASP Top 10 vulnerabilities\n';
        prompt += '- Injection attacks\n';
        prompt += '- Authentication/authorization issues\n';
        prompt += '- Data protection problems\n';
        prompt += '- Cryptographic weaknesses\n';
        break;

      case 'performance':
        prompt += 'Please analyze this code for performance issues, including:\n';
        prompt += '- Algorithm complexity\n';
        prompt += '- Memory usage patterns\n';
        prompt += '- I/O bottlenecks\n';
        prompt += '- Concurrency problems\n';
        prompt += '- Resource leaks\n';
        break;

      case 'documentation':
        prompt += 'Please analyze this code for documentation issues, including:\n';
        prompt += '- Missing documentation\n';
        prompt += '- Poor comment quality\n';
        prompt += '- API documentation gaps\n';
        prompt += '- Readability improvements\n';
        prompt += '- Documentation consistency\n';
        break;

      case 'architecture':
        prompt += 'Please analyze this code for architectural issues, including:\n';
        prompt += '- Design pattern misuse\n';
        prompt += '- Coupling and cohesion problems\n';
        prompt += '- Scalability concerns\n';
        prompt += '- Modularity issues\n';
        prompt += '- Architectural anti-patterns\n';
        break;

      default:
        prompt += 'Please provide a comprehensive code review covering:\n';
        prompt += '- Code quality\n';
        prompt += '- Security\n';
        prompt += '- Performance\n';
        prompt += '- Documentation\n';
        prompt += '- Architecture\n';
    }

    prompt +=
      '\nProvide specific, actionable recommendations. Format your response as a JSON object with issues, summary, and metrics.';

    return prompt;
  }

  private getSystemInstructionForAgent(agentName: string): string {
    const baseInstruction =
      'You are an expert code reviewer. Provide specific, actionable feedback.';

    const agentInstructions: Record<string, string> = {
      CodeQuality:
        'Focus on maintainability, readability, and best practices. Identify code smells and refactoring opportunities.',
      Security:
        'Focus on security vulnerabilities, data protection, and compliance. Identify OWASP Top 10 issues.',
      Performance:
        'Focus on efficiency, resource usage, and scalability. Identify bottlenecks and optimization opportunities.',
      Documentation:
        'Focus on documentation quality, clarity, and completeness. Identify gaps and improvement areas.',
      Architecture:
        'Focus on design patterns, coupling, cohesion, and scalability. Identify architectural anti-patterns.',
    };

    return `${baseInstruction} ${agentInstructions[agentName] || 'Provide comprehensive code review.'}`;
  }

  async testConnection(): Promise<boolean> {
    try {
      if (!this.isInitialized) {
        await this.initialize();
      }

      const testRequest: GeminiRequest = {
        prompt: 'Hello, please respond with "OK" if you can read this.',
        maxTokens: 10,
        temperature: 0.1,
      };

      const response = await this.generateContent(testRequest);
      return response.text.trim().toLowerCase().includes('ok');
    } catch (error) {
      console.error('Connection test failed:', error);
      return false;
    }
  }

  async getModelInfo(): Promise<any> {
    if (!this.model) {
      throw new Error('Model not initialized');
    }

    try {
      // Note: The GenerativeModel might not have a direct method to get model info
      // This is a workaround to get some basic info
      return {
        modelName: this.authService.getModelName(),
        temperature: this.authService.getModelConfig().temperature,
        maxTokens: this.authService.getModelConfig().maxOutputTokens,
      };
    } catch (error) {
      console.error('Failed to get model info:', error);
      return null;
    }
  }

  clearQueue(): void {
    this.requestQueue = [];
    this.activeRequests = 0;
    this.isProcessingQueue = false;
  }

  setRateLimit(delayMs: number): void {
    this.rateLimitDelay = delayMs;
  }

  setConcurrencyLimit(limit: number): void {
    this.concurrencyLimit = Math.max(1, Math.min(limit, 10)); // Limit between 1 and 10
  }

  getQueueStatus(): { queueLength: number; activeRequests: number } {
    return {
      queueLength: this.requestQueue.length,
      activeRequests: this.activeRequests,
    };
  }

  private getConfig<T>(key: string): T {
    const config = vscode.workspace.getConfiguration('geminiReviewer');
    return config.get<T>(key, <T>(<any>null));
  }

  // Helper method to parse JSON responses from Gemini
  parseJsonResponse<T>(text: string): T {
    try {
      // Try to extract JSON from markdown code blocks
      const jsonMatch = text.match(/```(?:json)?\n([\s\S]*?)\n```/) || text.match(/({[\s\S]*})/);

      if (jsonMatch) {
        return JSON.parse(jsonMatch[1]) as T;
      }

      // Try to parse the entire text as JSON
      return JSON.parse(text) as T;
    } catch (error) {
      console.error('Failed to parse JSON response:', error);
      console.log('Response text:', text);

      // Fallback: return a default object
      return {
        issues: [],
        summary: 'Failed to parse AI response',
        metrics: {},
      } as unknown as T;
    }
  }
}
