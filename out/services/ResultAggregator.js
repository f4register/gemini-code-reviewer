"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ResultAggregator = void 0;
const helperClasses_1 = require("../agents/helperClasses");
class ResultAggregator {
    static instance;
    conflictResolver;
    priorityCalculator;
    resultsCache = new Map();
    constructor() {
        this.conflictResolver = new helperClasses_1.ConflictResolver();
        this.priorityCalculator = new helperClasses_1.PriorityCalculator();
    }
    static getInstance() {
        if (!ResultAggregator.instance) {
            ResultAggregator.instance = new ResultAggregator();
        }
        return ResultAggregator.instance;
    }
    aggregateResults(filePath, agentResults) {
        const cacheKey = this.generateCacheKey(filePath, agentResults);
        const cachedResult = this.resultsCache.get(cacheKey);
        if (cachedResult) {
            return cachedResult;
        }
        // Collect all issues from all agents
        const allIssues = [];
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
        const aggregatedResult = {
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
    aggregateProjectResults(fileResults) {
        const projectResults = {};
        Object.entries(fileResults).forEach(([filePath, agentResults]) => {
            projectResults[filePath] = this.aggregateResults(filePath, agentResults);
        });
        return projectResults;
    }
    calculateAggregatedMetrics(agentResults) {
        const metrics = {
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
    extractAgentScore(agentName, metrics) {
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
        const defaultScores = {
            CodeQuality: 85,
            Security: 90,
            Performance: 80,
            Documentation: 75,
            Architecture: 85,
            Integration: 88,
        };
        return defaultScores[agentName] || 80;
    }
    calculateSummary(issues, agentResults) {
        const criticalIssues = issues.filter(issue => issue.type === 'critical').length;
        const highIssues = issues.filter(issue => issue.type === 'error').length;
        const mediumIssues = issues.filter(issue => issue.type === 'warning').length;
        const lowIssues = issues.filter(issue => issue.type === 'suggestion' || issue.type === 'info').length;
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
    generateCacheKey(filePath, agentResults) {
        const agentNames = Object.keys(agentResults).sort().join(',');
        const timestamp = Date.now();
        return `${filePath}:${agentNames}:${timestamp}`;
    }
    clearCache() {
        this.resultsCache.clear();
    }
    getCachedResult(filePath) {
        for (const [key, value] of this.resultsCache.entries()) {
            if (key.startsWith(filePath)) {
                return value;
            }
        }
        return undefined;
    }
    exportToJson(results) {
        return JSON.stringify(results, null, 2);
    }
    exportToCsv(results) {
        let csv = 'File,Agent,Issue Type,Message,Line,Priority\n';
        const processResult = (filePath, result) => {
            result.priorityIssues.forEach(issue => {
                const escapedMessage = issue.message.replace(/"/g, '""');
                csv += `"${filePath}","${issue.agent}","${issue.type}","${escapedMessage}",${issue.line || ''},${issue.priority}\n`;
            });
        };
        // Check if it's a single AggregatedResult or a Record of them
        if (this.isSingleResult(results)) {
            // Single result
            const result = results;
            processResult(result.filePath, result);
        }
        else {
            // Record of results
            const resultsRecord = results;
            Object.entries(resultsRecord).forEach(([filePath, result]) => {
                processResult(filePath, result);
            });
        }
        return csv;
    }
    // Helper to check if it's a single AggregatedResult
    isSingleResult(results) {
        return 'filePath' in results && 'summary' in results && 'aggregatedMetrics' in results;
    }
    generateReport(results, format = 'json') {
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
    generateMarkdownReport(results) {
        let markdown = '# Code Review Report\n\n';
        const now = new Date();
        markdown += `**Generated:** ${now.toISOString()}\n\n`;
        if (this.isSingleResult(results)) {
            // Single file
            const result = results;
            markdown += this.generateSingleFileMarkdown(result);
        }
        else {
            // Multiple files
            markdown += this.generateMultiFileMarkdown(results);
        }
        return markdown;
    }
    generateSingleFileMarkdown(result) {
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
    generateMultiFileMarkdown(results) {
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
exports.ResultAggregator = ResultAggregator;
//# sourceMappingURL=ResultAggregator.js.map