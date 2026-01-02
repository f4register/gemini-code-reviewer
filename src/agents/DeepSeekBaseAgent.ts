// src/agents/DeepSeekBaseAgent.ts
import { DeepSeekService } from '../services/DeepSeekService';

export abstract class DeepSeekBaseAgent {
  protected name: string;
  protected description: string;
  protected capabilities: string[];
  protected deepSeek: DeepSeekService;
  protected config: any;

  constructor(name: string, description: string, capabilities: string[]) {
    this.name = name;
    this.description = description;
    this.capabilities = capabilities;
    this.deepSeek = DeepSeekService.getInstance();
    this.config = this.loadConfig();
  }

  protected loadConfig(): any {
    // Load configuration for DeepSeek
    return {
      model: 'deepseek-ai/deepseek-v3.2-maas',
      maxTokens: 8192,
      temperature: 0.6,
      topP: 0.95,
    };
  }

  protected async callDeepSeek(prompt: string, systemInstruction: string): Promise<any> {
    try {
      console.log(`Calling DeepSeek API with prompt length: ${prompt.length}`);

      // Check if DeepSeek service is initialized
      if (!this.deepSeek.getProjectId()) {
        console.warn('DeepSeekService not initialized, returning stub response');
        return this.getStubResponse(prompt, systemInstruction);
      }

      const response = await this.deepSeek.generateContent(prompt, systemInstruction, {
        model: this.config.model,
        maxTokens: this.config.maxTokens,
        temperature: this.config.temperature,
        topP: this.config.topP,
        stream: false,
      });

      return this.processDeepSeekResponse(response);
    } catch (error) {
      console.error('DeepSeek API call failed:', error);
      return this.getFallbackResponse(prompt, systemInstruction, error);
    }
  }

  protected async callDeepSeekStream(
    prompt: string,
    systemInstruction: string,
    onChunk: (chunk: string, isComplete: boolean) => void
  ): Promise<void> {
    try {
      await this.deepSeek.generateContentStream(
        prompt,
        systemInstruction,
        {
          model: this.config.model,
          maxTokens: this.config.maxTokens,
          temperature: this.config.temperature,
          topP: this.config.topP,
        },
        onChunk
      );
    } catch (error: any) {
      // Fix: Add type annotation
      console.error('DeepSeek stream call failed:', error);
      onChunk('Stream failed: ' + error.message, true);
    }
  }

  private processDeepSeekResponse(response: any): any {
    if (!response || !response.choices || response.choices.length === 0) {
      return { issues: [], summary: 'No response from DeepSeek', metrics: {} };
    }

    const content = response.choices[0].message.content;

    try {
      // Try to parse as JSON
      const parsed = JSON.parse(content);
      return this.validateResponse(parsed);
    } catch {
      // If not JSON, treat as plain text
      return {
        issues: [],
        summary: content,
        metrics: {
          promptTokens: response.usage?.prompt_tokens || 0,
          completionTokens: response.usage?.completion_tokens || 0,
          totalTokens: response.usage?.total_tokens || 0,
          model: response.model,
        },
      };
    }
  }

  private validateResponse(response: any): any {
    const validated: any = {
      issues: [],
      summary: '',
      metrics: {},
    };

    if (Array.isArray(response.issues)) {
      validated.issues = response.issues;
    }

    if (typeof response.summary === 'string') {
      validated.summary = response.summary;
    }

    if (response.metrics && typeof response.metrics === 'object') {
      validated.metrics = response.metrics;
    }

    return validated;
  }

  private getStubResponse(prompt: string, systemInstruction: string): any {
    // Use the parameters instead of ignoring them
    const promptPreview = prompt.substring(0, 50);
    const instructionPreview = systemInstruction.substring(0, 50);

    return {
      issues: [
        {
          id: `stub-${Date.now()}`,
          type: 'info',
          message: `DeepSeek API not configured. Prompt: "${promptPreview}..."`,
          confidence: 0.5,
          tags: ['stub', 'api-not-configured', this.name.toLowerCase()],
        },
      ],
      summary: `DeepSeek API requires Google Cloud configuration. System instruction: "${instructionPreview}..."`,
      metrics: {
        aiAvailable: false,
        timestamp: Date.now(),
        model: 'stub',
        note: 'Configure Google Cloud project for DeepSeek AI',
      },
    };
  }

  private getFallbackResponse(prompt: string, systemInstruction: string, error: any): any {
    // Use all parameters
    const errorMessage = error?.message || 'Unknown API error';
    const promptLines = prompt.split('\n').length;
    const instructionLines = systemInstruction.split('\n').length;

    return {
      issues: [
        {
          id: `api-error-${Date.now()}`,
          type: 'warning',
          message: `DeepSeek API call failed: ${errorMessage}. Prompt had ${promptLines} lines, instruction had ${instructionLines} lines.`,
          confidence: 0.8,
          tags: ['api-error', 'fallback', this.name.toLowerCase()],
        },
      ],
      summary: `Fallback analysis due to API error: ${errorMessage}`,
      metrics: {
        apiError: true,
        errorMessage: errorMessage,
        timestamp: Date.now(),
        fallbackUsed: true,
        promptLines,
        instructionLines,
      },
    };
  }

  abstract analyze(filePath: string, content: string, context?: any, options?: any): Promise<any>;
}
