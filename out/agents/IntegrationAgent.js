"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.IntegrationAgent = void 0;
// src/agents/IntegrationAgent.ts
const EnhancedBaseAgent_1 = require("./EnhancedBaseAgent");
// Helper classes
class DataFlowAnalyzer {
    analyze(content) {
        const issues = [];
        const lines = content.split('\n');
        // Simple data flow analysis: track variable assignments and uses
        const variableAssignments = new Map();
        const variableUses = new Map();
        // Parse for variable assignments
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            // Look for variable assignments (simplified)
            const assignmentMatch = line.match(/(const|let|var)\s+(\w+)\s*=/);
            if (assignmentMatch) {
                const varName = assignmentMatch[2];
                if (!variableAssignments.has(varName)) {
                    variableAssignments.set(varName, []);
                }
                variableAssignments.get(varName)?.push(i + 1);
            }
            // Look for variable uses
            const useMatch = line.match(/\b(\w+)\b(?!\s*:)(?!\s*=)/g);
            if (useMatch) {
                useMatch.forEach(match => {
                    if (match.length > 2 && !['if', 'for', 'while', 'function', 'return'].includes(match)) {
                        if (!variableUses.has(match)) {
                            variableUses.set(match, []);
                        }
                        variableUses.get(match)?.push(i + 1);
                    }
                });
            }
        }
        // Check for uninitialized variables
        variableUses.forEach((uses, varName) => {
            if (!variableAssignments.has(varName)) {
                issues.push({
                    id: `uninitialized-${varName}`,
                    type: 'warning',
                    message: `Variable '${varName}' might be used before initialization`,
                    line: uses[0],
                    confidence: 0.6,
                    tags: ['data-flow', 'initialization'],
                });
            }
        });
        return issues;
    }
}
class ConflictResolver {
    resolveConflicts(issues) {
        const resolutions = [];
        // Group issues by location
        const locationGroups = new Map();
        issues.forEach(issue => {
            const location = `${issue.filePath || ''}:${issue.line || 0}`;
            if (!locationGroups.has(location)) {
                locationGroups.set(location, []);
            }
            locationGroups.get(location)?.push(issue);
        });
        // Resolve conflicts in each location
        locationGroups.forEach(locationIssues => {
            if (locationIssues.length > 1) {
                // Find the most confident issue
                const mostConfident = locationIssues.reduce((prev, current) => (prev.confidence || 0) > (current.confidence || 0) ? prev : current);
                resolutions.push({
                    issueId: mostConfident.id,
                    resolvedBy: 'confidence',
                    resolution: 'Selected most confident issue among conflicting reports',
                    confidence: mostConfident.confidence || 0.5,
                });
            }
        });
        return resolutions;
    }
}
class PriorityCalculator {
    calculatePriority(issue) {
        const factors = [];
        let priority = 5; // Default medium priority
        // Severity factor
        const severityMap = {
            critical: 1,
            error: 2,
            warning: 3,
            suggestion: 4,
            info: 5,
        };
        const issueType = issue.type;
        priority = severityMap[issueType] || 5;
        factors.push(`severity:${issueType}`);
        // Confidence factor
        if (issue.confidence > 0.8) {
            priority -= 1;
            factors.push('high-confidence');
        }
        else if (issue.confidence < 0.5) {
            priority += 1;
            factors.push('low-confidence');
        }
        // Code impact factor
        if (issue.tags?.includes('security')) {
            priority -= 1;
            factors.push('security-impact');
        }
        if (issue.tags?.includes('performance')) {
            priority -= 0.5;
            factors.push('performance-impact');
        }
        // Business impact factor
        if (issue.line && issue.line < 20) {
            priority -= 0.5; // Early in file - higher impact
            factors.push('early-in-file');
        }
        // Ensure priority is between 1-10
        priority = Math.max(1, Math.min(10, priority));
        return {
            issueId: issue.id,
            priority,
            factors,
            confidence: issue.confidence || 0.5,
        };
    }
}
// Rapid Performance Scan implementation
class RapidPerformanceScanner {
    scan(content) {
        const issues = [];
        const lines = content.split('\n');
        // Check for common performance anti-patterns
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            // Nested loops
            if (line.includes('for') && lines[i + 1]?.includes('for')) {
                issues.push({
                    id: `nested-loop-${i}`,
                    type: 'warning',
                    message: 'Potential nested loop detected - could be O(n²) complexity',
                    line: i + 1,
                    confidence: 0.7,
                    tags: ['performance', 'nested-loop'],
                });
            }
            // Large array allocations
            if (line.includes('new Array') || line.includes('[]')) {
                const sizeMatch = line.match(/new Array\((\d+)\)/);
                if (sizeMatch && parseInt(sizeMatch[1]) > 1000) {
                    issues.push({
                        id: `large-array-${i}`,
                        type: 'suggestion',
                        message: `Large array allocation (${sizeMatch[1]} elements)`,
                        line: i + 1,
                        confidence: 0.6,
                        tags: ['performance', 'memory'],
                    });
                }
            }
        }
        return issues;
    }
}
class IntegrationAgent extends EnhancedBaseAgent_1.EnhancedBaseAgent {
    conflictResolver;
    priorityCalculator;
    dataFlowAnalyzer;
    vulnerabilityDB;
    securityRules;
    rapidPerformanceScanner;
    constructor() {
        super('Integration', 'Integrates findings from all agents and provides prioritized recommendations', [
            'conflict-resolution',
            'priority-calculation',
            'results-synthesis',
            'action-planning',
            'metrics-aggregation',
        ]);
        this.conflictResolver = new ConflictResolver();
        this.priorityCalculator = new PriorityCalculator();
        this.dataFlowAnalyzer = new DataFlowAnalyzer();
        this.vulnerabilityDB = new Map();
        this.securityRules = [];
        this.rapidPerformanceScanner = new RapidPerformanceScanner();
        this.initializeVulnerabilityDB();
        this.initializeSecurityRules();
    }
    initializeVulnerabilityDB() {
        // Initialize with common vulnerabilities
        const vulnerabilities = [
            {
                id: 'sql-injection',
                type: 'security',
                severity: 'critical',
                description: 'SQL Injection allows attackers to execute malicious SQL statements.',
                remediation: 'Use parameterized queries or prepared statements.',
                cwe: 'CWE-89',
                owasp: 'A1:2017',
            },
            {
                id: 'xss',
                type: 'security',
                severity: 'high',
                description: 'Cross-Site Scripting allows attackers to inject client-side scripts.',
                remediation: 'Implement output encoding and use safe DOM APIs.',
                cwe: 'CWE-79',
                owasp: 'A7:2017',
            },
            {
                id: 'command-injection',
                type: 'security',
                severity: 'critical',
                description: 'Command Injection allows attackers to execute arbitrary commands.',
                remediation: 'Validate and sanitize input, use safe execution APIs.',
                cwe: 'CWE-78',
                owasp: 'A1:2017',
            },
        ];
        vulnerabilities.forEach(vuln => {
            this.vulnerabilityDB.set(vuln.id, vuln);
        });
    }
    initializeSecurityRules() {
        // Initialize security rules
        this.securityRules = [
            {
                name: 'SQL Injection Detection',
                description: 'Detect potential SQL injection vulnerabilities',
                pattern: /(['"]\s*\+\s*\w+\s*\+\s*['"])/,
                severity: 'critical',
            },
            {
                name: 'XSS Prevention',
                description: 'Check for proper output encoding to prevent XSS',
                pattern: /\.innerHTML\s*=/,
                severity: 'error',
            },
            {
                name: 'Hardcoded Secrets',
                description: 'Detect hardcoded API keys, passwords, and secrets',
                pattern: /(password|secret|token|api[_-]?key)\s*[:=]\s*['"][^'"]{8,}['"]/i,
                severity: 'critical',
            },
            {
                name: 'Input Validation',
                description: 'Check for proper input validation',
                severity: 'warning',
            },
            {
                name: 'Error Handling',
                description: 'Check for proper error handling and logging',
                severity: 'warning',
            },
        ];
    }
    async analyze(filePath, content, context) {
        const startTime = Date.now();
        // Extract agent results from context
        const agentResults = context?.agentResults || {};
        // Run rapid performance scan (if not already done by performance agent)
        const rapidIssues = await this.rapidPerformanceScan(filePath);
        // Run data flow analysis
        const dataFlowIssues = this.dataFlowAnalyzer.analyze(content);
        // Collect all issues from all agents
        const allIssues = [];
        // Add issues from agent results
        Object.entries(agentResults).forEach(([agentName, result]) => {
            if (result && Array.isArray(result.issues)) {
                result.issues.forEach((issue) => {
                    allIssues.push({
                        ...issue,
                        sourceAgent: agentName,
                        filePath,
                    });
                });
            }
        });
        // Add rapid scan issues
        rapidIssues.forEach(issue => {
            allIssues.push({
                ...issue,
                sourceAgent: 'Integration',
                filePath,
            });
        });
        // Add data flow issues
        dataFlowIssues.forEach(issue => {
            allIssues.push({
                ...issue,
                sourceAgent: 'Integration',
                filePath,
            });
        });
        // Apply security rules
        const securityRuleIssues = this.applySecurityRules(content);
        securityRuleIssues.forEach(issue => {
            allIssues.push({
                ...issue,
                sourceAgent: 'Integration',
                filePath,
            });
        });
        // Resolve conflicts between issues
        const conflicts = this.conflictResolver.resolveConflicts(allIssues);
        // Calculate priority scores
        const priorityScores = allIssues.map(issue => this.priorityCalculator.calculatePriority(issue));
        // Merge priority scores with issues
        const prioritizedIssues = allIssues.map(issue => {
            const score = priorityScores.find(s => s.issueId === issue.id);
            return {
                ...issue,
                priority: score?.priority || 5,
                priorityFactors: score?.factors || [],
            };
        });
        // Sort by priority
        const sortedIssues = prioritizedIssues.sort((a, b) => (a.priority || 5) - (b.priority || 5));
        // Calculate metrics
        const metrics = this.calculateIntegrationMetrics(sortedIssues, conflicts, agentResults);
        // Generate insights
        const insights = this.generateIntegrationInsights(sortedIssues, conflicts, metrics);
        // Generate action plan
        const actionPlan = this.generateActionPlan(sortedIssues);
        return {
            agent: this.name,
            issues: sortedIssues.slice(0, 50), // Limit to top 50 issues
            summary: this.generateIntegrationSummary(sortedIssues),
            metrics: {
                ...metrics,
                totalIssues: sortedIssues.length,
                uniqueAgents: new Set(sortedIssues.map(i => i.sourceAgent)).size,
                analysisTime: Date.now() - startTime,
            },
            insights: [...insights, ...actionPlan],
            timeSpent: Date.now() - startTime,
        };
    }
    async rapidPerformanceScan(content) {
        return this.rapidPerformanceScanner.scan(content);
    }
    applySecurityRules(content) {
        const issues = [];
        const lines = content.split('\n');
        this.securityRules.forEach(rule => {
            if (rule.pattern) {
                let match;
                rule.pattern.lastIndex = 0; // Reset regex
                while ((match = rule.pattern.exec(content)) !== null) {
                    const lineNumber = this.getLineNumber(content, match.index);
                    issues.push({
                        id: `security-rule-${rule.name.toLowerCase().replace(/\s+/g, '-')}-${match.index}`,
                        type: rule.severity,
                        message: `Security rule violation: ${rule.name}`,
                        description: rule.description,
                        line: lineNumber,
                        codeSnippet: lines[lineNumber - 1]?.trim() || match[0],
                        suggestion: 'Review and fix according to security best practices.',
                        confidence: 0.8,
                        tags: ['security', 'rule', rule.name.toLowerCase().replace(/\s+/g, '-')],
                    });
                }
            }
        });
        return issues;
    }
    getLineNumber(content, index) {
        const lines = content.substring(0, index).split('\n');
        return lines.length;
    }
    calculateIntegrationMetrics(issues, conflicts, agentResults) {
        const criticalCount = issues.filter(i => i.type === 'critical').length;
        const errorCount = issues.filter(i => i.type === 'error').length;
        const warningCount = issues.filter(i => i.type === 'warning').length;
        const suggestionCount = issues.filter(i => i.type === 'suggestion').length;
        const infoCount = issues.filter(i => i.type === 'info').length;
        const securityCount = issues.filter(i => i.tags?.includes('security')).length;
        const performanceCount = issues.filter(i => i.tags?.includes('performance')).length;
        const qualityCount = issues.filter(i => i.tags?.includes('quality') || i.tags?.includes('code-quality')).length;
        // Calculate agent coverage
        const agents = Object.keys(agentResults);
        const agentCoverage = agents.length > 0 ? agents.length / 5 : 0; // Assuming 5 possible agents
        // Calculate overall quality score with type-safe indexing
        const totalWeightedScore = issues.reduce((sum, issue) => {
            const weightMap = {
                critical: 5,
                error: 4,
                warning: 3,
                suggestion: 2,
                info: 1,
            };
            // Use type assertion to ensure issue.type is a valid key
            const issueType = issue.type;
            return sum + (weightMap[issueType] || 1);
        }, 0);
        const maxPossibleScore = issues.length * 5;
        const qualityScore = maxPossibleScore > 0 ? 100 - (totalWeightedScore / maxPossibleScore) * 100 : 100;
        return {
            criticalIssues: criticalCount,
            errorIssues: errorCount,
            warningIssues: warningCount,
            suggestionIssues: suggestionCount,
            infoIssues: infoCount,
            totalIssues: issues.length,
            securityIssues: securityCount,
            performanceIssues: performanceCount,
            qualityIssues: qualityCount,
            conflictCount: conflicts.length,
            agentCoverage: Math.round(agentCoverage * 100),
            qualityScore: Math.round(qualityScore),
            riskScore: Math.min(100, criticalCount * 40 + errorCount * 20 + warningCount * 5),
        };
    }
    generateIntegrationSummary(metrics) {
        const criticalCount = metrics.criticalIssues || 0;
        const errorCount = metrics.errorIssues || 0;
        const totalIssues = metrics.totalIssues || 0;
        let summary = `Integrated analysis found ${totalIssues} total issues. `;
        if (criticalCount > 0) {
            summary += `🚨 ${criticalCount} critical issue${criticalCount > 1 ? 's' : ''} require immediate attention. `;
        }
        if (errorCount > 0) {
            summary += `⚠️ ${errorCount} error${errorCount > 1 ? 's' : ''} should be addressed soon. `;
        }
        if (criticalCount === 0 && errorCount === 0 && totalIssues > 0) {
            summary += `Most issues are warnings or suggestions that can be addressed during regular maintenance.`;
        }
        else if (totalIssues === 0) {
            summary = `Excellent! No issues found in the integrated analysis.`;
        }
        summary += ` Overall code quality score: ${metrics.qualityScore || 100}/100.`;
        return summary;
    }
    generateIntegrationInsights(issues, conflicts, metrics) {
        const insights = [];
        // Priority insights
        const criticalIssues = issues.filter(i => i.type === 'critical');
        if (criticalIssues.length > 0) {
            insights.push(`🚨 ${criticalIssues.length} critical issues found - focus on these first`);
        }
        // Category insights
        const securityIssues = issues.filter(i => i.tags?.includes('security'));
        if (securityIssues.length > 0) {
            insights.push(`🔒 ${securityIssues.length} security issues - review for vulnerabilities`);
        }
        const performanceIssues = issues.filter(i => i.tags?.includes('performance'));
        if (performanceIssues.length > 0) {
            insights.push(`⚡ ${performanceIssues.length} performance issues - consider optimization`);
        }
        // Conflict insights
        if (conflicts.length > 0) {
            insights.push(`🔄 ${conflicts.length} conflicts resolved - review resolution decisions`);
        }
        // Quality score insight
        const qualityScore = metrics.qualityScore || 100;
        if (qualityScore < 70) {
            insights.push(`📉 Code quality score is low (${qualityScore}/100) - consider refactoring`);
        }
        else if (qualityScore > 90) {
            insights.push(`📈 Excellent code quality score (${qualityScore}/100) - keep it up!`);
        }
        // Distribution insight
        const agentSources = new Set(issues.map(i => i.sourceAgent));
        if (agentSources.size > 1) {
            insights.push(`🤝 ${agentSources.size} agents contributed to this analysis`);
        }
        return insights.slice(0, 5); // Limit to 5 insights
    }
    generateActionPlan(issues) {
        const actions = [];
        const criticalIssues = issues.filter(i => i.type === 'critical');
        const securityIssues = issues.filter(i => i.tags?.includes('security'));
        const performanceIssues = issues.filter(i => i.tags?.includes('performance'));
        if (criticalIssues.length > 0) {
            actions.push(`**Immediate Actions (${criticalIssues.length} items):**`);
            criticalIssues.slice(0, 3).forEach(issue => {
                actions.push(`  • ${issue.message.substring(0, 50)}...`);
            });
            if (criticalIssues.length > 3) {
                actions.push(`  • ...and ${criticalIssues.length - 3} more critical issues`);
            }
        }
        if (securityIssues.length > 0) {
            actions.push(`**Security Review (${securityIssues.length} items):**`);
            actions.push(`  • Review all security findings in detail`);
            actions.push(`  • Prioritize based on exploitability and impact`);
        }
        if (performanceIssues.length > 0) {
            actions.push(`**Performance Optimization (${performanceIssues.length} items):**`);
            actions.push(`  • Profile code to validate performance findings`);
            actions.push(`  • Implement caching and optimization strategies`);
        }
        if (issues.length > 0) {
            actions.push(`**General Maintenance:**`);
            actions.push(`  • Address warnings and suggestions in batches`);
            actions.push(`  • Update documentation based on findings`);
            actions.push(`  • Consider automated testing for identified patterns`);
        }
        return actions;
    }
}
exports.IntegrationAgent = IntegrationAgent;
//# sourceMappingURL=IntegrationAgent.js.map