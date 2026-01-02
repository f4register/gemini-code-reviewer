// src/managers/DeepSeekAgentManager.ts
import * as vscode from 'vscode';
import { DeepSeekSecurityAgent } from '../agents/DeepSeekSecurityAgent';

export class DeepSeekAgentManager {
  private context: vscode.ExtensionContext;
  private securityAgent: DeepSeekSecurityAgent;

  constructor(context: vscode.ExtensionContext) {
    this.context = context;
    this.securityAgent = new DeepSeekSecurityAgent();
  }

  async analyzeFile(filePath: string, content: string): Promise<any> {
    try {
      const result = await this.securityAgent.analyze(filePath, content);
      return {
        'DeepSeek Security': result,
      };
    } catch (error) {
      console.error('DeepSeek analysis failed:', error);
      return {
        'DeepSeek Security': {
          agent: 'DeepSeek Security',
          issues: [
            {
              id: 'deepseek-error',
              type: 'error' as const,
              message: `${this.context.asAbsolutePath} Analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
              confidence: 1.0,
              tags: ['error', 'analysis-failed'],
            },
          ],
          summary: 'Analysis failed',
          metrics: { error: true },
          insights: ['Analysis failed due to error'],
          timeSpent: 0,
        },
      };
    }
  }

  async analyzeProject(
    filesWithContent: Array<{ path: string; content: string }>
  ): Promise<Map<string, any>> {
    const results = new Map<string, any>();

    for (const file of filesWithContent) {
      try {
        const fileResult = await this.analyzeFile(file.path, file.content);
        results.set(file.path, fileResult);
      } catch (error) {
        console.error(`Failed to analyze ${file.path}:`, error);
      }
    }

    return results;
  }

  clearCache(): void {
    // Clear any cached data if needed
  }
}
