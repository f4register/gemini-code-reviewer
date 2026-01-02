// src/managers/AgentManager.ts
import * as vscode from 'vscode';
import { EnhancedBaseAgent, EnhancedAnalysisResult } from '../agents/EnhancedBaseAgent';
import { EnhancedCodeQualityAgent } from '../agents/EnhancedCodeQualityAgent';
import { EnhancedDocumentationAgent } from '../agents/EnhancedDocumentationAgent';
import { EnhancedArchitectureAgent } from '../agents/EnhancedArchitectureAgent';
import { EnhancedSecurityAgent } from '../agents/EnhancedSecurityAgent';
import { EnhancedPerformanceAgent } from '../agents/EnhancedPerformanceAgent';
import { IntegrationAgent } from '../agents/IntegrationAgent';

interface EnhancedAnalysisResultWithMetadata extends EnhancedAnalysisResult {
  metadata?: {
    filePath?: string;
    analyzedAt?: string;
    agentVersion?: string;
  };
}

class PriorityCalculator {
  calculatePriorities(issues: any[]): any[] {
    return issues
      .map(issue => {
        let priority = 50; // Default priority

        const typeWeights: Record<string, number> = {
          critical: 100,
          error: 75,
          warning: 50,
          suggestion: 25,
          info: 10,
        };

        priority = typeWeights[issue.type] || 50;

        // Adjust by confidence
        priority *= issue.confidence || 0.5;

        // Add tag-based adjustments
        if (issue.tags) {
          if (issue.tags.includes('security')) priority *= 1.3;
          if (issue.tags.includes('performance-critical')) priority *= 1.2;
          if (issue.tags.includes('data-loss')) priority *= 1.5;
        }

        // Ensure priority is between 1-100
        priority = Math.max(1, Math.min(100, Math.round(priority)));

        return {
          ...issue,
          priority,
          priorityScore: priority,
        };
      })
      .sort((a, b) => b.priority - a.priority);
  }
}

interface AgentConfiguration {
  enabledAgents: string[];
  useLocalAnalysis: boolean;
  cacheResults: boolean;
  cacheDuration: number;
  concurrencyLimit: number;
  maxFileSize: number;
  enableAI: boolean;
  minConfidence: number;
  maxIssuesPerFile: number;
}

export class AgentManager {
  private agents: Map<string, EnhancedBaseAgent> = new Map();
  private enabledAgents: Set<string> = new Set();
  private priorityCalculator: PriorityCalculator;
  private cache: Map<string, any> = new Map();
  private context: vscode.ExtensionContext;
  private config!: AgentConfiguration;

  constructor(context: vscode.ExtensionContext) {
    this.context = context;
    this.priorityCalculator = new PriorityCalculator();

    this.initializeAgents();
    this.loadConfiguration();
  }

  private initializeAgents(): void {
    try {
      console.log('Initializing agents...');

      // Initialize all available agents
      const agents = [
        { key: 'quality', agent: new EnhancedCodeQualityAgent() },
        { key: 'documentation', agent: new EnhancedDocumentationAgent() },
        { key: 'architecture', agent: new EnhancedArchitectureAgent() },
        { key: 'security', agent: new EnhancedSecurityAgent(this.context) },
        { key: 'performance', agent: new EnhancedPerformanceAgent() },
        { key: 'integration', agent: new IntegrationAgent() },
      ];

      for (const { key, agent } of agents) {
        try {
          this.agents.set(key, agent);
          console.log(`✓ Initialized agent: ${key} (${agent.getName()})`);
        } catch (error) {
          console.warn(`✗ Failed to initialize agent ${key}:`, error);
        }
      }

      // Enable default agents
      const defaultAgents = ['quality', 'documentation', 'security'];
      this.enableAgents(defaultAgents);
      console.log(`Default agents enabled: ${defaultAgents.join(', ')}`);
    } catch (error) {
      console.error('Failed to initialize agents:', error);
      // Initialize at least the basic agents as fallback
      this.agents.set('quality', new EnhancedCodeQualityAgent());
      this.agents.set('documentation', new EnhancedDocumentationAgent());
      this.enableAgents(['quality', 'documentation']);
    }
  }

  private loadConfiguration(): void {
    try {
      const config = vscode.workspace.getConfiguration('geminiReviewer');

      this.config = {
        enabledAgents: config.get<string[]>('enabledAgents', [
          'quality',
          'documentation',
          'security',
        ]),
        useLocalAnalysis: config.get<boolean>('useLocalAnalysis', true),
        cacheResults: config.get<boolean>('cacheResults', true),
        cacheDuration: config.get<number>('cacheDuration', 300), // 5 minutes
        concurrencyLimit: config.get<number>('concurrencyLimit', 3),
        maxFileSize: config.get<number>('maxFileSize', 1048576), // 1MB
        enableAI: config.get<boolean>('enableAI', true),
        minConfidence: config.get<number>('minConfidence', 0.3),
        maxIssuesPerFile: config.get<number>('maxIssuesPerFile', 100),
      };

      console.log('Configuration loaded:', this.config);
      this.enableAgents(this.config.enabledAgents);
    } catch (error) {
      console.warn('Failed to load configuration, using defaults:', error);
      this.config = {
        enabledAgents: ['quality', 'documentation', 'security'],
        useLocalAnalysis: true,
        cacheResults: true,
        cacheDuration: 300,
        concurrencyLimit: 3,
        maxFileSize: 1048576,
        enableAI: true,
        minConfidence: 0.3,
        maxIssuesPerFile: 100,
      };
    }
  }

  public enableAgents(agentKeys: string[]): void {
    this.enabledAgents.clear();
    agentKeys.forEach(key => {
      if (this.agents.has(key)) {
        this.enabledAgents.add(key);
        console.log(`Enabled agent: ${key}`);
      } else {
        console.warn(
          `Agent "${key}" not found. Available agents: ${Array.from(this.agents.keys()).join(', ')}`
        );
      }
    });
  }

  public disableAgent(agentKey: string): void {
    this.enabledAgents.delete(agentKey);
    console.log(`Disabled agent: ${agentKey}`);
  }

  public getEnabledAgents(): string[] {
    return Array.from(this.enabledAgents);
  }

  public getAgentStatus(): Record<string, { enabled: boolean; capabilities: string[] }> {
    const status: Record<string, { enabled: boolean; capabilities: string[] }> = {};

    for (const [key, agent] of this.agents.entries()) {
      status[key] = {
        enabled: this.enabledAgents.has(key),
        capabilities: agent.getCapabilities?.() || [],
      };
    }

    return status;
  }

  public async analyzeFile(
    filePath: string,
    content: string,
    context?: any
  ): Promise<Record<string, EnhancedAnalysisResult>> {
    const startTime = Date.now();

    // Generate cache key with content hash for better cache accuracy
    const contentHash = this.hashString(content);
    const cacheKey = `analysis:${filePath}:${contentHash}:${Array.from(this.enabledAgents).sort().join(',')}`;

    // Check cache
    if (this.config.cacheResults) {
      const cached = this.cache.get(cacheKey);
      if (cached && Date.now() - cached.timestamp < this.config.cacheDuration * 1000) {
        console.log(`Using cached analysis for ${filePath}`);
        return cached.data;
      }
    }

    // Check file size
    if (content.length > this.config.maxFileSize) {
      console.warn(
        `File ${filePath} exceeds size limit (${content.length} > ${this.config.maxFileSize})`
      );
      return this.createSizeLimitError(filePath, content.length);
    }

    const results: Record<string, EnhancedAnalysisResultWithMetadata> = {};
    const enabledAgentKeys = this.getEnabledAgents();

    if (enabledAgentKeys.length === 0) {
      console.warn('No agents enabled for analysis');
      return results;
    }

    console.log(
      `Analyzing ${filePath} (${content.length} chars) with agents: ${enabledAgentKeys.join(', ')}`
    );

    // Run agents with limited concurrency
    const concurrencyLimit = this.config.concurrencyLimit;
    const agentQueue = [...enabledAgentKeys];
    const runningPromises: Promise<void>[] = [];

    while (agentQueue.length > 0 || runningPromises.length > 0) {
      // Start new agents while under concurrency limit
      while (agentQueue.length > 0 && runningPromises.length < concurrencyLimit) {
        const agentKey = agentQueue.shift()!;
        const agent = this.agents.get(agentKey);

        if (!agent) {
          console.warn(`Agent ${agentKey} not found, skipping`);
          continue;
        }

        const promise = this.runAgentAnalysis(
          agentKey,
          agent,
          filePath,
          content,
          context,
          results
        ).finally(() => {
          // Remove from running promises when done
          const index = runningPromises.indexOf(promise);
          if (index > -1) {
            runningPromises.splice(index, 1);
          }
        });

        runningPromises.push(promise);
      }

      // Wait for at least one agent to complete if we're at the concurrency limit
      if (runningPromises.length >= concurrencyLimit && runningPromises.length > 0) {
        await Promise.race(runningPromises);
      }

      // If no more agents to start and some are still running, wait for them
      if (agentQueue.length === 0 && runningPromises.length > 0) {
        await Promise.all(runningPromises);
      }
    }

    // Post-process all results
    this.postProcessResults(results, filePath);

    const totalTime = Date.now() - startTime;
    console.log(`Analysis completed in ${totalTime}ms for ${filePath}`);

    // Cache results
    if (this.config.cacheResults) {
      this.cache.set(cacheKey, {
        data: results,
        timestamp: Date.now(),
        filePath,
        contentHash,
      });

      // Clean up old cache entries
      this.cleanupCache();
    }

    return results as Record<string, EnhancedAnalysisResult>;
  }

  private async runAgentAnalysis(
    agentKey: string,
    agent: EnhancedBaseAgent,
    filePath: string,
    content: string,
    context: any,
    results: Record<string, EnhancedAnalysisResultWithMetadata>
  ): Promise<void> {
    try {
      console.log(`Running ${agentKey} agent...`);
      const agentStartTime = Date.now();

      // Prepare agent context
      const agentContext = {
        ...context,
        config: this.config,
        filePath,
        timestamp: Date.now(),
      };

      const result = (await agent.analyze(
        filePath,
        content,
        agentContext
      )) as EnhancedAnalysisResultWithMetadata;

      // Apply priority scoring
      if (result.issues && Array.isArray(result.issues)) {
        result.issues = this.priorityCalculator.calculatePriorities(result.issues);

        // Filter by minimum confidence
        result.issues = result.issues.filter(
          (issue: any) => (issue.confidence || 0) >= this.config.minConfidence
        );

        // Limit number of issues
        if (result.issues.length > this.config.maxIssuesPerFile) {
          result.issues = result.issues.slice(0, this.config.maxIssuesPerFile);
          result.summary += ` (showing top ${this.config.maxIssuesPerFile} issues)`;
        }
      }

      results[agentKey] = {
        ...result,
        timeSpent: Date.now() - agentStartTime,
      };

      console.log(
        `${agentKey} agent completed in ${Date.now() - agentStartTime}ms with ${result.issues?.length || 0} issues`
      );
    } catch (error: any) {
      console.error(`Agent ${agentKey} failed:`, error);
      results[agentKey] = this.createAgentErrorResult(agentKey, error);
    }
  }

  private postProcessResults(
    results: Record<string, EnhancedAnalysisResultWithMetadata>,
    filePath: string
  ): void {
    // Add metadata to each result
    Object.keys(results).forEach(agentKey => {
      const result = results[agentKey];
      result.metadata = {
        ...result.metadata,
        filePath,
        analyzedAt: new Date().toISOString(),
        agentVersion: '1.0.0',
      };
    });
  }

  public async analyzeProject(
    files: Array<{ path: string; content: string }>,
    context?: any
  ): Promise<Map<string, Record<string, EnhancedAnalysisResult>>> {
    const projectResults = new Map<string, Record<string, EnhancedAnalysisResult>>();

    console.log(`Starting project analysis for ${files.length} files...`);

    // Prepare progress reporting
    const progressIncrement = Math.max(1, Math.floor(files.length / 10));
    let processedFiles = 0;

    // Process files with limited concurrency
    const concurrencyLimit = this.config.concurrencyLimit;
    const fileQueue = [...files];
    const runningPromises: Promise<void>[] = [];

    while (fileQueue.length > 0 || runningPromises.length > 0) {
      // Start new files while under concurrency limit
      while (fileQueue.length > 0 && runningPromises.length < concurrencyLimit) {
        const file = fileQueue.shift()!;

        const promise = this.analyzeFile(file.path, file.content, context)
          .then(result => {
            projectResults.set(file.path, result);
            processedFiles++;

            // Report progress
            if (processedFiles % progressIncrement === 0) {
              const progress = ((processedFiles / files.length) * 100).toFixed(1);
              console.log(
                `Project analysis progress: ${progress}% (${processedFiles}/${files.length} files)`
              );
            }
          })
          .catch(error => {
            console.error(`Failed to analyze ${file.path}:`, error);
            projectResults.set(file.path, this.createFileErrorResult(file.path, error));
            processedFiles++;
          })
          .finally(() => {
            // Remove from running promises when done
            const index = runningPromises.indexOf(promise);
            if (index > -1) {
              runningPromises.splice(index, 1);
            }
          });

        runningPromises.push(promise);
      }

      // Wait for at least one file to complete if we're at the concurrency limit
      if (runningPromises.length >= concurrencyLimit && runningPromises.length > 0) {
        await Promise.race(runningPromises);
      }
    }

    console.log(`Project analysis complete. Analyzed ${processedFiles} files.`);
    return projectResults;
  }

  public async analyzeProjectSummary(
    files: Array<{ path: string; content: string }>,
    context?: any
  ): Promise<{
    summary: any;
    fileResults: Map<string, Record<string, EnhancedAnalysisResult>>;
  }> {
    const fileResults = await this.analyzeProject(files, context);

    // Generate project-wide summary
    const summary = this.generateProjectSummary(fileResults);

    return {
      summary,
      fileResults,
    };
  }

  private generateProjectSummary(
    fileResults: Map<string, Record<string, EnhancedAnalysisResult>>
  ): any {
    const summary: any = {
      totalFiles: fileResults.size,
      agentsUsed: new Set<string>(),
      totalIssues: 0,
      issuesBySeverity: {
        critical: 0,
        error: 0,
        warning: 0,
        suggestion: 0,
        info: 0,
      },
      issuesByAgent: {},
      filesWithCriticalIssues: [],
      filesWithErrors: [],
      overallQualityScore: 0,
    };

    let totalQualityScore = 0;
    let filesWithScores = 0;

    for (const [filePath, agentResults] of fileResults.entries()) {
      let fileHasCritical = false;
      let fileHasError = false;

      for (const [agentKey, result] of Object.entries(agentResults)) {
        summary.agentsUsed.add(agentKey);

        // Count issues
        if (result.issues && Array.isArray(result.issues)) {
          summary.totalIssues += result.issues.length;

          // Initialize agent counter if needed
          if (!summary.issuesByAgent[agentKey]) {
            summary.issuesByAgent[agentKey] = 0;
          }
          summary.issuesByAgent[agentKey] += result.issues.length;

          // Count by severity
          for (const issue of result.issues) {
            const severity = issue.type || 'info';
            if (summary.issuesBySeverity[severity] !== undefined) {
              summary.issuesBySeverity[severity]++;
            }

            if (severity === 'critical') fileHasCritical = true;
            if (severity === 'error') fileHasError = true;
          }
        }

        // Accumulate quality scores
        if (result.metrics && typeof result.metrics.qualityScore === 'number') {
          totalQualityScore += result.metrics.qualityScore;
          filesWithScores++;
        }
      }

      // Track files with critical issues or errors
      if (fileHasCritical) {
        summary.filesWithCriticalIssues.push(filePath);
      }
      if (fileHasError) {
        summary.filesWithErrors.push(filePath);
      }
    }

    // Calculate overall quality score
    if (filesWithScores > 0) {
      summary.overallQualityScore = Math.round(totalQualityScore / filesWithScores);
    }

    summary.agentsUsed = Array.from(summary.agentsUsed);

    return summary;
  }

  public clearCache(): void {
    const cacheSize = this.cache.size;
    this.cache.clear();
    console.log(`Cache cleared (removed ${cacheSize} entries)`);
  }

  private cleanupCache(): void {
    const now = Date.now();
    const maxAge = this.config.cacheDuration * 1000;
    let removedCount = 0;

    for (const [key, value] of this.cache.entries()) {
      if (now - value.timestamp > maxAge) {
        this.cache.delete(key);
        removedCount++;
      }
    }

    if (removedCount > 0) {
      console.log(`Cleaned up ${removedCount} expired cache entries`);
    }
  }

  public getAgent(agentKey: string): EnhancedBaseAgent | undefined {
    return this.agents.get(agentKey);
  }

  public getAvailableAgents(): string[] {
    return Array.from(this.agents.keys());
  }

  public getAgentCapabilities(agentKey: string): string[] {
    const agent = this.agents.get(agentKey);
    return agent?.getCapabilities?.() || [];
  }

  public getConfiguration(): AgentConfiguration {
    return { ...this.config };
  }

  public updateConfiguration(updates: Partial<AgentConfiguration>): void {
    this.config = { ...this.config, ...updates };

    // Update enabled agents if changed
    if (updates.enabledAgents) {
      this.enableAgents(updates.enabledAgents);
    }

    console.log('Configuration updated:', this.config);
  }

  public resetConfiguration(): void {
    this.loadConfiguration();
    console.log('Configuration reset to defaults');
  }

  public getCacheStats(): { size: number } {
    return {
      size: this.cache.size,
    };
  }

  public async warmupAgents(): Promise<void> {
    console.log('Warming up agents...');
    const warmupPromises: Promise<void>[] = [];

    for (const agent of this.agents.values()) {
      if (typeof (agent as any).initialize === 'function') {
        warmupPromises.push(
          (agent as any).initialize().catch((error: any) => {
            console.warn('Agent warmup failed:', error);
          })
        );
      }
    }

    await Promise.all(warmupPromises);
    console.log('Agents warmed up');
  }

  private hashString(str: string): string {
    // Simple hash function for cache keys
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(36);
  }

  private createSizeLimitError(
    filePath: string,
    fileSize: number
  ): Record<string, EnhancedAnalysisResult> {
    const errorResult: EnhancedAnalysisResult = {
      agent: 'AgentManager',
      issues: [
        {
          id: 'file-too-large',
          type: 'error',
          message: `File exceeds size limit (${fileSize} bytes > ${this.config.maxFileSize} bytes)`,
          suggestion: 'Split the file into smaller parts or adjust the maxFileSize configuration.',
          confidence: 1.0,
          tags: ['size-limit', 'configuration'],
        },
      ],
      summary: `${filePath}: File too large for analysis (${fileSize} bytes)`,
      metrics: {
        fileSize,
        maxFileSize: this.config.maxFileSize,
        exceededBy: fileSize - this.config.maxFileSize,
      },
      insights: ['Consider splitting the file or increasing maxFileSize in settings'],
      timeSpent: 0,
    };

    return { 'agent-manager': errorResult };
  }

  private createAgentErrorResult(
    agentKey: string,
    error: Error
  ): EnhancedAnalysisResultWithMetadata {
    return {
      agent: agentKey,
      issues: [
        {
          id: `agent-error-${Date.now()}`,
          type: 'error',
          message: `Agent analysis failed: ${error.message}`,
          suggestion:
            'Check agent configuration and try again. If the problem persists, disable this agent.',
          confidence: 1.0,
          tags: ['agent-error', agentKey],
        },
      ],
      summary: `Analysis failed for ${agentKey} agent`,
      metrics: { error: error.message, timestamp: new Date().toISOString() },
      insights: ['Agent encountered an error. Check logs for details.'],
      timeSpent: 0,
      metadata: {
        agentVersion: '1.0.0',
        analyzedAt: new Date().toISOString(),
      },
    };
  }

  private createFileErrorResult(
    filePath: string,
    error: Error
  ): Record<string, EnhancedAnalysisResult> {
    const errorResult: EnhancedAnalysisResult = {
      agent: 'AgentManager',
      issues: [
        {
          id: `file-error-${Date.now()}`,
          type: 'error',
          message: `Failed to analyze file: ${error.message}`,
          line: 1,
          suggestion: 'Check file permissions and ensure the file is valid source code.',
          confidence: 1.0,
          tags: ['file-error', 'analysis-failed'],
        },
      ],
      summary: `Failed to analyze ${filePath}`,
      metrics: { error: error.message, filePath },
      insights: ['File analysis failed. Check the file format and permissions.'],
      timeSpent: 0,
    };

    return { 'agent-manager': errorResult };
  }
}

// Export type for configuration
export type { AgentConfiguration };
