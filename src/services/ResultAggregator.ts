// src/services/ResultAggregator.ts
import { EnhancedAnalysisResult } from '../agents/EnhancedBaseAgent';
import { ConflictResolver, PriorityCalculator } from '../agents/helperClasses';

export interface AggregatedResult {
  filePath: string;
  results: Record<string, EnhancedAnalysisResult>;
  summary: AggregatedSummary;
  aggregatedMetrics: AggregatedMetrics;
  priorityIssues: PriorityIssue[];
}

export interface AggregatedSummary {
  totalIssues: number;
  criticalIssues: number;
  highIssues: number;
  mediumIssues: number;
  lowIssues: number;
  filesAnalyzed: number;
  agentsUsed: string[];
  overallQualityScore: number;
}

export interface AggregatedMetrics {
  qualityScore: number;
  securityScore: number;
  performanceScore: number;
  documentationScore: number;
  architectureScore: number;
  overallScore: number;
}

export interface PriorityIssue {
  id: string;
  type: 'critical' | 'error' | 'warning' | 'info' | 'suggestion';
  message: string;
  agent: string;
  filePath: string;
  line?: number;
  priority: number;
  fixSuggestion?: string;
}

export class ResultAggregator {
  private static instance: ResultAggregator;
  private conflictResolver: ConflictResolver;
  private priorityCalculator: PriorityCalculator;
  private resultsCache: Map<string, AggregatedResult> = new Map();

  private constructor() {
    this.conflictResolver = new ConflictResolver();
    this.priorityCalculator = new PriorityCalculator();
  }

  static getInstance(): ResultAggregator {
    if (!ResultAggregator.instance) {
      ResultAggregator.instance = new ResultAggregator();
    }
    return ResultAggregator.instance;
  }

  aggregateResults(
    filePath: string,
    agentResults: Record<string, EnhancedAnalysisResult>
  ): AggregatedResult {
    const cacheKey = this.generateCacheKey(filePath, agentResults);
    const cachedResult = this.resultsCache.get(cacheKey);

    if (cachedResult) {
      return cachedResult;
    }

    // Collect all issues from all agents
    const allIssues: Array<{
      id: string;
      type: 'critical' | 'error' | 'warning' | 'info' | 'suggestion';
      message: string;
      agent: string;
      filePath: string;
      line?: number;
      confidence: number;
      tags: string[];
    }> = [];

    Object.entries(agentResults).forEach(([agentName, result]) => {
      if (result.issues) {
        result.issues.forEach(issue => {
          allIssues.push({
            ...issue,
            agent: agentName,
            filePath,
          });
        });
      }
    });

    // Resolve conflicts between different agents
    const resolvedIssues = this.conflictResolver.resolveConflicts(allIssues);

    // Calculate priorities
    const priorityIssues = this.priorityCalculator.calculatePriorities(resolvedIssues, {
      filePath,
      agentResults,
    });

    // Calculate metrics
    const aggregatedMetrics = this.calculateAggregatedMetrics(agentResults);
    const summary = this.calculateSummary(resolvedIssues, agentResults);

    const aggregatedResult: AggregatedResult = {
      filePath,
      results: agentResults,
      summary,
      aggregatedMetrics,
      priorityIssues,
    };

    // Cache the result
    this.resultsCache.set(cacheKey, aggregatedResult);

    return aggregatedResult;
  }

  aggregateProjectResults(
    fileResults: Record<string, Record<string, EnhancedAnalysisResult>>
  ): Record<string, AggregatedResult> {
    const projectResults: Record<string, AggregatedResult> = {};

    Object.entries(fileResults).forEach(([filePath, agentResults]) => {
      projectResults[filePath] = this.aggregateResults(filePath, agentResults);
    });

    return projectResults;
  }

  private calculateAggregatedMetrics(
    agentResults: Record<string, EnhancedAnalysisResult>
  ): AggregatedMetrics {
    const metrics: AggregatedMetrics = {
      qualityScore: 0,
      securityScore: 0,
      performanceScore: 0,
      documentationScore: 0,
      architectureScore: 0,
      overallScore: 0,
    };

    let totalScore = 0;
    let agentCount = 0;

    Object.entries(agentResults).forEach(([agentName, result]) => {
      // Extract quality scores from agent metrics
      const agentScore = this.extractAgentScore(agentName, result.metrics);

      switch (agentName.toLowerCase()) {
        case 'codequality':
        case 'quality':
          metrics.qualityScore = agentScore;
          break;
        case 'security':
          metrics.securityScore = agentScore;
          break;
        case 'performance':
          metrics.performanceScore = agentScore;
          break;
        case 'documentation':
          metrics.documentationScore = agentScore;
          break;
        case 'architecture':
          metrics.architectureScore = agentScore;
          break;
      }

      totalScore += agentScore;
      agentCount++;
    });

    if (agentCount > 0) {
      metrics.overallScore = Math.round(totalScore / agentCount);
    }

    return metrics;
  }

  private extractAgentScore(agentName: string, metrics: any): number {
    // Try to extract a score from various possible metric names
    const scoreKeys = [
      'score',
      'qualityScore',
      'securityScore',
      'performanceScore',
      'documentationScore',
      'architectureScore',
      `${agentName.toLowerCase()}Score`,
    ];

    for (const key of scoreKeys) {
      if (metrics[key] !== undefined) {
        const score = Number(metrics[key]);
        if (!isNaN(score) && score >= 0 && score <= 100) {
          return score;
        }
      }
    }

    // Default score based on agent
    const defaultScores: Record<string, number> = {
      CodeQuality: 85,
      Security: 90,
      Performance: 80,
      Documentation: 75,
      Architecture: 85,
      Integration: 88,
    };

    return defaultScores[agentName] || 80;
  }

  private calculateSummary(
    issues: any[],
    agentResults: Record<string, EnhancedAnalysisResult>
  ): AggregatedSummary {
    const criticalIssues = issues.filter(issue => issue.type === 'critical').length;
    const highIssues = issues.filter(issue => issue.type === 'error').length;
    const mediumIssues = issues.filter(issue => issue.type === 'warning').length;
    const lowIssues = issues.filter(
      issue => issue.type === 'suggestion' || issue.type === 'info'
    ).length;

    // Calculate overall quality score
    const totalIssues = issues.length;
    const issuePenalty = Math.min(totalIssues * 2, 50); // Max 50% penalty
    const baseScore = 100;
    const qualityScore = Math.max(0, baseScore - issuePenalty);

    return {
      totalIssues,
      criticalIssues,
      highIssues,
      mediumIssues,
      lowIssues,
      filesAnalyzed: 1, // For single file aggregation
      agentsUsed: Object.keys(agentResults),
      overallQualityScore: Math.round(qualityScore),
    };
  }

  private generateCacheKey(
    filePath: string,
    agentResults: Record<string, EnhancedAnalysisResult>
  ): string {
    const agentNames = Object.keys(agentResults).sort().join(',');
    const timestamp = Date.now();
    return `${filePath}:${agentNames}:${timestamp}`;
  }

  clearCache(): void {
    this.resultsCache.clear();
  }

  getCachedResult(filePath: string): AggregatedResult | undefined {
    for (const [key, value] of this.resultsCache.entries()) {
      if (key.startsWith(filePath)) {
        return value;
      }
    }
    return undefined;
  }

  exportToJson(results: AggregatedResult | Record<string, AggregatedResult>): string {
    return JSON.stringify(results, null, 2);
  }

  exportToCsv(results: AggregatedResult | Record<string, AggregatedResult>): string {
    let csv = 'File,Agent,Issue Type,Message,Line,Priority\n';

    const processResult = (filePath: string, result: AggregatedResult) => {
      result.priorityIssues.forEach(issue => {
        const escapedMessage = issue.message.replace(/"/g, '""');
        csv += `"${filePath}","${issue.agent}","${issue.type}","${escapedMessage}",${issue.line || ''},${issue.priority}\n`;
      });
    };

    // Check if it's a single AggregatedResult or a Record of them
    if (this.isSingleResult(results)) {
      // Single result
      const result = results as AggregatedResult;
      processResult(result.filePath, result);
    } else {
      // Record of results
      const resultsRecord = results as Record<string, AggregatedResult>;
      Object.entries(resultsRecord).forEach(([filePath, result]) => {
        processResult(filePath, result);
      });
    }

    return csv;
  }

  // Helper to check if it's a single AggregatedResult
  private isSingleResult(
    results: AggregatedResult | Record<string, AggregatedResult>
  ): results is AggregatedResult {
    return 'filePath' in results && 'summary' in results && 'aggregatedMetrics' in results;
  }

  generateReport(
    results: AggregatedResult | Record<string, AggregatedResult>,
    format: 'json' | 'csv' | 'markdown' = 'json'
  ): string {
    switch (format) {
      case 'json':
        return this.exportToJson(results);
      case 'csv':
        return this.exportToCsv(results);
      case 'markdown':
        return this.generateMarkdownReport(results);
      default:
        return this.exportToJson(results);
    }
  }

  private generateMarkdownReport(
    results: AggregatedResult | Record<string, AggregatedResult>
  ): string {
    let markdown = '# Code Review Report\n\n';
    const now = new Date();
    markdown += `**Generated:** ${now.toISOString()}\n\n`;

    if (this.isSingleResult(results)) {
      // Single file
      const result = results as AggregatedResult;
      markdown += this.generateSingleFileMarkdown(result);
    } else {
      // Multiple files
      markdown += this.generateMultiFileMarkdown(results as Record<string, AggregatedResult>);
    }

    return markdown;
  }

  private generateSingleFileMarkdown(result: AggregatedResult): string {
    let markdown = `## File: ${result.filePath}\n\n`;

    // Summary
    markdown += '### Summary\n\n';
    markdown += `- **Overall Quality Score:** ${result.summary.overallQualityScore}/100\n`;
    markdown += `- **Total Issues:** ${result.summary.totalIssues}\n`;
    markdown += `- **Critical Issues:** ${result.summary.criticalIssues}\n`;
    markdown += `- **High Priority Issues:** ${result.summary.highIssues}\n`;
    markdown += `- **Medium Priority Issues:** ${result.summary.mediumIssues}\n`;
    markdown += `- **Low Priority Issues:** ${result.summary.lowIssues}\n\n`;

    // Metrics
    markdown += '### Metrics\n\n';
    markdown += `- **Quality:** ${result.aggregatedMetrics.qualityScore}/100\n`;
    markdown += `- **Security:** ${result.aggregatedMetrics.securityScore}/100\n`;
    markdown += `- **Performance:** ${result.aggregatedMetrics.performanceScore}/100\n`;
    markdown += `- **Documentation:** ${result.aggregatedMetrics.documentationScore}/100\n`;
    markdown += `- **Architecture:** ${result.aggregatedMetrics.architectureScore}/100\n`;
    markdown += `- **Overall:** ${result.aggregatedMetrics.overallScore}/100\n\n`;

    // Priority Issues
    if (result.priorityIssues.length > 0) {
      markdown += '### Priority Issues\n\n';
      markdown += '| Priority | Type | Agent | Message | Line |\n';
      markdown += '|----------|------|-------|---------|------|\n';

      result.priorityIssues.forEach(issue => {
        const priorityIcon = issue.priority >= 90 ? '🔴' : issue.priority >= 70 ? '🟠' : '🟡';
        markdown += `| ${priorityIcon} ${issue.priority} | ${issue.type} | ${issue.agent} | ${issue.message} | ${issue.line || 'N/A'} |\n`;
      });
    }

    return markdown;
  }

  private generateMultiFileMarkdown(results: Record<string, AggregatedResult>): string {
    let markdown = '## Project Summary\n\n';

    let totalFiles = 0;
    let totalIssues = 0;
    let totalCritical = 0;
    let totalHigh = 0;
    let totalMedium = 0;
    let totalLow = 0;
    let totalQualityScore = 0;

    Object.values(results).forEach(result => {
      totalFiles++;
      totalIssues += result.summary.totalIssues;
      totalCritical += result.summary.criticalIssues;
      totalHigh += result.summary.highIssues;
      totalMedium += result.summary.mediumIssues;
      totalLow += result.summary.lowIssues;
      totalQualityScore += result.summary.overallQualityScore;
    });

    const avgQualityScore = Math.round(totalQualityScore / totalFiles);

    markdown += `- **Files Analyzed:** ${totalFiles}\n`;
    markdown += `- **Average Quality Score:** ${avgQualityScore}/100\n`;
    markdown += `- **Total Issues:** ${totalIssues}\n`;
    markdown += `- **Critical Issues:** ${totalCritical}\n`;
    markdown += `- **High Priority Issues:** ${totalHigh}\n`;
    markdown += `- **Medium Priority Issues:** ${totalMedium}\n`;
    markdown += `- **Low Priority Issues:** ${totalLow}\n\n`;

    // File breakdown
    markdown += '## File Breakdown\n\n';
    markdown += '| File | Quality Score | Issues | Critical | High |\n';
    markdown += '|------|---------------|--------|----------|------|\n';

    Object.entries(results).forEach(([filePath, result]) => {
      const truncatedPath = filePath.length > 50 ? '...' + filePath.slice(-47) : filePath;
      markdown += `| ${truncatedPath} | ${result.summary.overallQualityScore} | ${result.summary.totalIssues} | ${result.summary.criticalIssues} | ${result.summary.highIssues} |\n`;
    });

    return markdown;
  }
}
