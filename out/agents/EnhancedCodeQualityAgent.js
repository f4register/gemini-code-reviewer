"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EnhancedCodeQualityAgent = void 0;
const EnhancedBaseAgent_1 = require("./EnhancedBaseAgent");
class EnhancedCodeQualityAgent extends EnhancedBaseAgent_1.EnhancedBaseAgent {
    complexityMetrics;
    codePatterns;
    bestPractices;
    constructor() {
        // FIX: Remove unused context parameter
        super('CodeQuality', 'Advanced code quality analysis with pattern detection and best practices', [
            'complexity-analysis',
            'code-smell-detection',
            'best-practices',
            'refactoring-suggestions',
            'duplicate-detection',
        ]);
        // FIX: Initialize and actually use complexityMetrics
        this.complexityMetrics = {
            maxCyclomaticComplexity: 15,
            maxMethodLength: 50,
            maxClassLength: 500,
            maxNestingDepth: 4,
            maxParameters: 5,
        };
        this.codePatterns = new Map();
        this.bestPractices = new Map();
        // Initialize patterns
        this.initializeCodePatterns();
        this.initializeBestPractices();
    }
    initializeCodePatterns() {
        this.codePatterns.set('long_function', /(function\s+\w+\s*\(|const\s+\w+\s*=\s*\(|async\s+function)/);
        this.codePatterns.set('nested_if', /if\s*\(.*\)\s*\{[\s\S]*?if\s*\(/);
        this.codePatterns.set('magic_number', /(?<![\w.])(\d{3,})(?![\w.])/);
    }
    initializeBestPractices() {
        this.bestPractices.set('javascript', [
            'Use const for variables that never change',
            'Use let for variables that change',
            'Avoid var declarations',
        ]);
        this.bestPractices.set('typescript', ['Use explicit type annotations', 'Avoid using any type']);
    }
    async analyze(filePath, content, context) {
        const startTime = Date.now();
        // FIX: Use hybridAnalyze correctly (4 arguments, not 5)
        const result = await this.hybridAnalyze(content, this.buildAIPrompt(filePath, content, context), this.buildSystemInstruction(), async () => await this.localCodeAnalysis(filePath, content) // FIX: Pass local analysis function
        );
        // FIX: Actually use complexity metrics in the result
        result.metrics = {
            ...result.metrics,
            complexityMetrics: this.calculateComplexityMetrics(content),
            ...this.complexityMetrics,
        };
        result.timeSpent = Date.now() - startTime;
        return result;
    }
    // FIX: Make localCodeAnalysis actually use filePath and complexity metrics
    async localCodeAnalysis(filePath, content) {
        const issues = [];
        const language = this.detectLanguage(filePath);
        // Check file size
        const lines = content.split('\n').length;
        if (lines > this.complexityMetrics.maxClassLength) {
            issues.push({
                id: 'file-too-large',
                type: 'warning',
                message: `File is large (${lines} lines). Consider breaking it into smaller files.`,
                confidence: 0.7,
                tags: ['size', 'maintainability', language],
            });
        }
        // Check code patterns
        this.codePatterns.forEach((pattern, patternName) => {
            const matches = content.match(pattern);
            if (matches) {
                issues.push({
                    id: `pattern-${patternName}`,
                    type: 'warning',
                    message: `Found ${patternName} pattern`,
                    confidence: 0.6,
                    tags: ['pattern', patternName, language],
                });
            }
        });
        // Check for best practices based on language
        const languageBestPractices = this.bestPractices.get(language);
        if (languageBestPractices) {
            // Simple check: look for violations
            if (language === 'javascript' || language === 'typescript') {
                const varCount = (content.match(/\bvar\s+\w+/g) || []).length;
                if (varCount > 0) {
                    issues.push({
                        id: 'avoid-var',
                        type: 'suggestion',
                        message: `Found ${varCount} 'var' declarations. Consider using 'const' or 'let' instead.`,
                        confidence: 0.8,
                        tags: ['best-practice', 'es6', language],
                    });
                }
            }
        }
        // Calculate complexity
        const complexity = this.calculateComplexityScore(content);
        if (complexity > this.complexityMetrics.maxCyclomaticComplexity * 0.7) {
            issues.push({
                id: 'high-complexity',
                type: 'warning',
                message: `Code complexity is high (score: ${complexity.toFixed(2)})`,
                confidence: 0.6,
                tags: ['complexity', 'maintainability', language],
            });
        }
        return issues;
    }
    // FIX: Actually use the context parameter if provided
    buildAIPrompt(filePath, content, context) {
        const language = this.detectLanguage(filePath);
        const fileType = this.getFileType(filePath);
        const complexityScore = this.calculateComplexityScore(content);
        let prompt = `Analyze this ${language} code for quality issues:\n`;
        prompt += `File: ${filePath}\n`;
        prompt += `Type: ${fileType}\n`;
        prompt += `Complexity Score: ${complexityScore.toFixed(2)}\n\n`;
        // Add context if provided
        if (context && typeof context === 'object') {
            prompt += `Context:\n${JSON.stringify(context, null, 2)}\n\n`;
        }
        prompt += `Code:\n\`\`\`${language}\n${content}\n\`\`\``;
        return prompt;
    }
    buildSystemInstruction() {
        return `You are a code quality expert. Analyze code for:
1. Code smells and anti-patterns
2. Best practices violations
3. Complexity issues
4. Maintainability concerns
5. Refactoring opportunities

Focus on:
- Single Responsibility Principle
- Open/Closed Principle
- Code duplication
- Naming conventions
- Error handling
- Performance implications

Provide specific, actionable suggestions.`;
    }
    // FIX: Add helper methods to actually use complexityMetrics
    calculateComplexityScore(content) {
        let score = 0;
        const lines = content.split('\n');
        // Count control structures
        const patterns = [
            /if\s*\(/g,
            /for\s*\(/g,
            /while\s*\(/g,
            /switch\s*\(/g,
            /catch\s*\(/g,
            /\?\s*:/g,
            /&&/g,
            /\|\|/g,
        ];
        patterns.forEach(pattern => {
            const matches = content.match(pattern);
            if (matches) {
                score += matches.length;
            }
        });
        // Account for nesting depth
        let maxNesting = 0;
        let currentNesting = 0;
        lines.forEach(line => {
            const openBraces = (line.match(/{/g) || []).length;
            const closeBraces = (line.match(/}/g) || []).length;
            currentNesting += openBraces - closeBraces;
            maxNesting = Math.max(maxNesting, currentNesting);
        });
        score += maxNesting * 2;
        // Normalize by lines
        if (lines.length > 0) {
            score = (score / lines.length) * 10;
        }
        return Math.min(score, 20); // Cap at 20
    }
    calculateComplexityMetrics(content) {
        const lines = content.split('\n');
        const functions = (content.match(/(function|=>|def|fn)\s+\w+/g) || []).length;
        const classes = (content.match(/class\s+\w+/g) || []).length;
        const imports = (content.match(/import|require/g) || []).length;
        return {
            lines: lines.length,
            functions,
            classes,
            imports,
            complexityScore: this.calculateComplexityScore(content),
            averageLineLength: lines.reduce((sum, line) => sum + line.length, 0) / Math.max(lines.length, 1),
            commentDensity: this.calculateCommentDensity(content),
        };
    }
    calculateCommentDensity(content) {
        const lines = content.split('\n');
        const commentLines = lines.filter(line => {
            const trimmed = line.trim();
            return (trimmed.startsWith('//') ||
                trimmed.startsWith('#') ||
                trimmed.startsWith('/*') ||
                trimmed.includes('*/'));
        }).length;
        return lines.length > 0 ? commentLines / lines.length : 0;
    }
    getFileType(filePath) {
        if (filePath.includes('test') || filePath.includes('spec'))
            return 'Test';
        if (filePath.includes('config') || filePath.includes('settings'))
            return 'Configuration';
        if (filePath.includes('util') || filePath.includes('helper'))
            return 'Utility';
        if (filePath.includes('model') || filePath.includes('entity'))
            return 'Model';
        if (filePath.includes('service') || filePath.includes('provider'))
            return 'Service';
        if (filePath.includes('controller') || filePath.includes('handler'))
            return 'Controller';
        return 'Source';
    }
}
exports.EnhancedCodeQualityAgent = EnhancedCodeQualityAgent;
//# sourceMappingURL=EnhancedCodeQualityAgent.js.map