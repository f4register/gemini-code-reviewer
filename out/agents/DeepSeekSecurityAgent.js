"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DeepSeekSecurityAgent = void 0;
// src/agents/DeepSeekSecurityAgent.ts
const DeepSeekBaseAgent_1 = require("./DeepSeekBaseAgent");
class DeepSeekSecurityAgent extends DeepSeekBaseAgent_1.DeepSeekBaseAgent {
    securityPatterns;
    vulnerabilityDB; // FIX: Actually use this property
    constructor() {
        super('DeepSeek Security', 'Security analysis using DeepSeek AI via Google Cloud', [
            'vulnerability-detection',
            'code-scanning',
            'threat-modeling',
            'compliance-checking',
        ]);
        this.securityPatterns = new Map();
        this.vulnerabilityDB = new Map();
        this.initializePatterns();
        this.initializeVulnerabilityDB(); // FIX: Initialize the DB
    }
    initializePatterns() {
        // Basic security patterns
        this.securityPatterns.set('sql-injection', new RegExp(/(["']\s*\+\s*[\w$]+\s*\+\s*["'])/g));
        this.securityPatterns.set('xss', new RegExp(/\.innerHTML\s*=/g));
        this.securityPatterns.set('command-injection', new RegExp(/(exec|spawn|system)\s*\([^)]*\+/g));
        this.securityPatterns.set('hardcoded-secret', new RegExp(/(password|secret|token|api[_-]?key)\s*[:=]\s*["'][^"']{8,}["']/gi));
    }
    // FIX: Add method to initialize vulnerability database
    initializeVulnerabilityDB() {
        // Add common vulnerabilities to the database
        this.vulnerabilityDB.set('sql-injection', {
            severity: 'critical',
            cwe: 'CWE-89',
            description: 'SQL Injection allows attackers to execute malicious SQL statements.',
            remediation: 'Use parameterized queries or prepared statements.',
            reference: 'https://owasp.org/www-community/attacks/SQL_Injection',
        });
        this.vulnerabilityDB.set('xss', {
            severity: 'high',
            cwe: 'CWE-79',
            description: 'Cross-Site Scripting allows attackers to inject client-side scripts.',
            remediation: 'Implement output encoding and use safe DOM APIs.',
            reference: 'https://owasp.org/www-community/attacks/xss/',
        });
        this.vulnerabilityDB.set('command-injection', {
            severity: 'critical',
            cwe: 'CWE-78',
            description: 'Command Injection allows attackers to execute arbitrary commands.',
            remediation: 'Validate and sanitize input, use safe execution APIs.',
            reference: 'https://owasp.org/www-community/attacks/Command_Injection',
        });
        this.vulnerabilityDB.set('hardcoded-secret', {
            severity: 'critical',
            cwe: 'CWE-798',
            description: 'Use of Hard-coded Credentials exposes sensitive information.',
            remediation: 'Use environment variables or secure secret management.',
            reference: 'https://owasp.org/www-community/vulnerabilities/Use_of_Hard-coded_Credentials',
        });
    }
    async analyze(filePath, content, context) {
        const startTime = Date.now();
        // First, run local pattern matching
        const localIssues = await this.runLocalSecurityScan(filePath, content);
        // Then use DeepSeek for advanced analysis
        let aiResult = { issues: [], summary: '', metrics: {} };
        // FIX: Pass filePath to the method
        if (this.needsDeepSeekAnalysis(filePath, content, localIssues)) {
            aiResult = await this.deepSeekSecurityAnalysis(filePath, content, context);
        }
        const allIssues = this.mergeIssues([...localIssues, ...aiResult.issues]);
        return {
            agent: this.name,
            issues: this.prioritizeIssues(allIssues),
            summary: aiResult.summary || this.generateSecuritySummary(allIssues),
            metrics: {
                ...this.calculateSecurityMetrics(allIssues),
                ...aiResult.metrics,
                analysisTime: Date.now() - startTime,
            },
            insights: this.generateSecurityInsights(allIssues),
            timeSpent: Date.now() - startTime,
        };
    }
    // FIX: Add filePath parameter to the method
    needsDeepSeekAnalysis(filePath, content, localIssues) {
        const isLargeFile = content.length > 1000;
        const hasSuspiciousPatterns = localIssues.length > 0;
        const isSecurityCritical = filePath.includes('auth') ||
            filePath.includes('login') ||
            filePath.includes('password') ||
            filePath.includes('api');
        return isLargeFile || hasSuspiciousPatterns || isSecurityCritical;
    }
    // FIX: Actually use the filePath parameter (not just for language detection)
    async runLocalSecurityScan(filePath, content) {
        const issues = [];
        const lines = content.split('\n');
        // FIX: Get language and file type from the filePath (use them)
        const language = this.detectLanguage(filePath);
        const fileType = this.getFileType(filePath);
        // Check each security pattern
        this.securityPatterns.forEach((pattern, patternName) => {
            let match;
            // Reset regex lastIndex for global regex
            pattern.lastIndex = 0;
            while ((match = pattern.exec(content)) !== null) {
                const lineNumber = this.getLineNumber(content, match.index);
                const vulnerabilityInfo = this.vulnerabilityDB.get(patternName);
                issues.push({
                    id: `${patternName}-${match.index}-${filePath}`,
                    type: this.getIssueType(patternName),
                    message: this.getIssueMessage(patternName),
                    line: lineNumber,
                    codeSnippet: lines[lineNumber - 1]?.trim() || match[0],
                    suggestion: this.getIssueSuggestion(patternName),
                    confidence: 0.7,
                    tags: [
                        'security',
                        patternName,
                        language,
                        fileType,
                        `file:${filePath.split('/').pop()}`, // Include filename in tags
                    ],
                    // FIX: Add vulnerability database info if available
                    ...(vulnerabilityInfo && { vulnerability: vulnerabilityInfo }),
                });
            }
        });
        return issues;
    }
    async deepSeekSecurityAnalysis(filePath, content, context) {
        const language = this.detectLanguage(filePath);
        const prompt = this.buildSecurityPrompt(filePath, content, context);
        const systemInstruction = `You are a cybersecurity expert specializing in ${language} code analysis.
Your task is to identify security vulnerabilities, suggest fixes, and provide security best practices.

ANALYSIS GUIDELINES:
1. Focus on OWASP Top 10 vulnerabilities
2. Consider business impact and exploitability
3. Provide specific code fixes when possible
4. Reference CWE and CVEs when applicable
5. Prioritize critical vulnerabilities

RESPONSE FORMAT: JSON with:
- issues: Array of vulnerability objects with type, message, line, suggestion, confidence, tags
- summary: Overall security assessment
- metrics: Risk score, vulnerability count, remediation effort
- insights: Key security recommendations

CRITICAL ISSUES: SQL injection, command injection, authentication bypass, data exposure
HIGH ISSUES: XSS, CSRF, insecure deserialization, broken access control
MEDIUM ISSUES: Security misconfigurations, sensitive data logging
LOW ISSUES: Information disclosure, weak cryptography`;
        return await this.callDeepSeek(prompt, systemInstruction);
    }
    buildSecurityPrompt(filePath, content, context) {
        const language = this.detectLanguage(filePath);
        const fileType = this.getFileType(filePath);
        return `SECURITY CODE REVIEW REQUEST

FILE INFORMATION:
- Path: ${filePath}
- Language: ${language}
- Type: ${fileType}
- Size: ${content.length} characters, ${content.split('\n').length} lines

PROJECT CONTEXT:
${JSON.stringify(context?.projectContext || {}, null, 2)}

CODE TO REVIEW:
\`\`\`${language}
${content}
\`\`\`

ANALYSIS REQUEST:
1. Identify all security vulnerabilities and code smells
2. Classify by severity (critical, high, medium, low)
3. Provide specific line numbers and code snippets
4. Suggest concrete fixes with code examples
5. Estimate remediation effort and priority
6. Consider ${language}-specific security best practices
7. Include compliance considerations (GDPR, PCI-DSS, HIPAA if applicable)
8. Provide security metrics and risk assessment

FOCUS AREAS:
- Input validation and sanitization
- Authentication and authorization
- Data protection and encryption
- Error handling and logging
- Dependency security
- API security
- Configuration security
- Session management
- Cryptographic practices

RESPONSE FORMAT: Return JSON with issues array, summary, metrics, and insights.`;
    }
    // Helper methods
    getLineNumber(content, index) {
        const lines = content.substring(0, index).split('\n');
        return lines.length;
    }
    detectLanguage(filePath) {
        const ext = filePath.split('.').pop()?.toLowerCase() || '';
        const languageMap = {
            js: 'javascript',
            ts: 'typescript',
            py: 'python',
            java: 'java',
            cpp: 'c++',
            cs: 'csharp',
            go: 'go',
            rs: 'rust',
            php: 'php',
        };
        return languageMap[ext] || 'unknown';
    }
    getFileType(filePath) {
        if (filePath.includes('test') || filePath.includes('spec'))
            return 'Test';
        if (filePath.includes('config'))
            return 'Configuration';
        if (filePath.includes('api') || filePath.includes('route'))
            return 'API';
        if (filePath.includes('auth') || filePath.includes('login'))
            return 'Authentication';
        if (filePath.includes('model') || filePath.includes('entity'))
            return 'Data Model';
        return 'Source Code';
    }
    getIssueType(patternName) {
        const severityMap = {
            'sql-injection': 'critical',
            'command-injection': 'critical',
            'hardcoded-secret': 'critical',
            xss: 'error',
        };
        return severityMap[patternName] || 'warning';
    }
    getIssueMessage(patternName) {
        const messageMap = {
            'sql-injection': 'Potential SQL injection vulnerability',
            xss: 'Potential Cross-Site Scripting vulnerability',
            'command-injection': 'Potential command injection vulnerability',
            'hardcoded-secret': 'Hardcoded secret detected',
        };
        return messageMap[patternName] || `Security issue: ${patternName}`;
    }
    getIssueSuggestion(patternName) {
        const suggestionMap = {
            'sql-injection': 'Use parameterized queries or prepared statements',
            xss: 'Implement output encoding and use safe DOM APIs',
            'command-injection': 'Validate and sanitize input, use safe execution APIs',
            'hardcoded-secret': 'Use environment variables or secure secret management',
        };
        return suggestionMap[patternName] || 'Review and fix the security issue';
    }
    mergeIssues(issues) {
        const uniqueIssues = new Map();
        issues.forEach(issue => {
            const key = `${issue.type}-${issue.line}-${issue.message.substring(0, 50)}`;
            if (!uniqueIssues.has(key) ||
                (uniqueIssues.get(key).confidence || 0) < (issue.confidence || 0)) {
                uniqueIssues.set(key, issue);
            }
        });
        return Array.from(uniqueIssues.values());
    }
    prioritizeIssues(issues) {
        const priorityOrder = {
            critical: 0,
            error: 1,
            warning: 2,
            suggestion: 3,
            info: 4,
        };
        return issues.sort((a, b) => {
            const aPriority = priorityOrder[a.type] || 5;
            const bPriority = priorityOrder[b.type] || 5;
            if (aPriority === bPriority) {
                return (b.confidence || 0) - (a.confidence || 0);
            }
            return aPriority - bPriority;
        });
    }
    generateSecuritySummary(issues) {
        const criticalCount = issues.filter(i => i.type === 'critical').length;
        const errorCount = issues.filter(i => i.type === 'error').length;
        const total = issues.length;
        if (total === 0)
            return 'No security issues found.';
        if (criticalCount > 0)
            return `Found ${criticalCount} critical security issue(s) requiring immediate attention.`;
        if (errorCount > 0)
            return `Found ${errorCount} security error(s) that should be addressed soon.`;
        return `Found ${total} security issue(s). Review recommended.`;
    }
    calculateSecurityMetrics(issues) {
        const criticalCount = issues.filter(i => i.type === 'critical').length;
        const errorCount = issues.filter(i => i.type === 'error').length;
        const warningCount = issues.filter(i => i.type === 'warning').length;
        const total = issues.length;
        const riskScore = Math.min(100, criticalCount * 40 + errorCount * 20 + warningCount * 5);
        return {
            riskScore,
            criticalIssues: criticalCount,
            errorIssues: errorCount,
            warningIssues: warningCount,
            totalIssues: total,
            riskLevel: criticalCount > 0 ? 'HIGH' : errorCount > 0 ? 'MEDIUM' : warningCount > 0 ? 'LOW' : 'NONE',
        };
    }
    generateSecurityInsights(issues) {
        const insights = [];
        const criticalCount = issues.filter(i => i.type === 'critical').length;
        const errorCount = issues.filter(i => i.type === 'error').length;
        if (criticalCount > 0) {
            insights.push(`🚨 ${criticalCount} critical security vulnerabilities found - immediate action required`);
        }
        if (errorCount > 0) {
            insights.push(`⚠️ ${errorCount} security errors identified - address within 1-2 weeks`);
        }
        const injectionIssues = issues.filter(i => i.tags?.includes('sql-injection') ||
            i.tags?.includes('command-injection') ||
            i.tags?.includes('xss')).length;
        if (injectionIssues > 0) {
            insights.push(`💉 ${injectionIssues} injection vulnerabilities detected - implement input validation`);
        }
        const secretIssues = issues.filter(i => i.tags?.includes('hardcoded-secret')).length;
        if (secretIssues > 0) {
            insights.push(`🔑 ${secretIssues} hardcoded secrets found - use environment variables or secrets manager`);
        }
        return insights.slice(0, 5);
    }
}
exports.DeepSeekSecurityAgent = DeepSeekSecurityAgent;
//# sourceMappingURL=DeepSeekSecurityAgent.js.map