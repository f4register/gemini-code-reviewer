"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EnhancedDocumentationAgent = void 0;
// src/agents/EnhancedDocumentationAgent.ts
const EnhancedBaseAgent_1 = require("./EnhancedBaseAgent");
class CommentAnalyzer {
    analyze(content) {
        const issues = [];
        const lines = content.split('\n');
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            // Check for commented code
            if (this.isCommentedCode(line)) {
                issues.push({
                    type: 'commented-code',
                    line: i + 1,
                    message: 'Commented out code detected',
                    suggestion: 'Remove commented code or convert to documentation.',
                    confidence: 0.9,
                });
            }
            // Check for TODO/FIXME comments
            if (line.includes('TODO') || line.includes('FIXME')) {
                const todoMatch = line.match(/(TODO|FIXME)(?::|\s+)(.+)/i);
                if (!todoMatch || todoMatch[2].trim().length < 10) {
                    issues.push({
                        type: 'vague-todo',
                        line: i + 1,
                        message: 'Vague TODO/FIXME comment',
                        suggestion: 'Add specific details: what needs to be done, why, and by when.',
                        confidence: 0.8,
                    });
                }
            }
            // Check for outdated comments
            if (this.isLikelyOutdatedComment(line, lines, i)) {
                issues.push({
                    type: 'outdated-comment',
                    line: i + 1,
                    message: 'Possible outdated comment',
                    suggestion: 'Update comment to reflect current code or remove if no longer accurate.',
                    confidence: 0.7,
                });
            }
        }
        return issues;
    }
    isCommentedCode(line) {
        const trimmed = line.trim();
        // Check for commented code patterns
        if (trimmed.startsWith('// ') && trimmed.length > 5) {
            // Look for code-like patterns in comments
            const codePatterns = [
                /\b(if|for|while|return|const|let|var|function|class)\b/,
                /[{}();=]/,
                /\b[a-zA-Z_][a-zA-Z0-9_]*\s*\(/,
                /\b\d+\b/,
            ];
            const commentText = trimmed.substring(2).trim();
            return codePatterns.some(pattern => pattern.test(commentText));
        }
        return false;
    }
    isLikelyOutdatedComment(line, lines, index) {
        const trimmed = line.trim();
        if (!(trimmed.startsWith('//') || trimmed.startsWith('/*'))) {
            return false;
        }
        // Check if comment mentions code that doesn't exist nearby
        const commentText = trimmed.toLowerCase();
        const nextLines = lines
            .slice(index + 1, index + 6)
            .join(' ')
            .toLowerCase();
        // Look for words in comment that should appear in nearby code
        const codeWords = ['function', 'class', 'method', 'variable', 'parameter', 'return'];
        const mentionedWords = codeWords.filter(word => commentText.includes(word));
        if (mentionedWords.length > 0) {
            const foundInCode = mentionedWords.some(word => nextLines.includes(word));
            return !foundInCode;
        }
        return false;
    }
}
class DocstringValidator {
    validate(docstring, element, language) {
        const issues = [];
        if (!docstring || docstring.trim().length === 0) {
            return {
                valid: false,
                issues: [
                    {
                        type: 'missing',
                        message: 'Missing docstring',
                        confidence: 1.0,
                    },
                ],
            };
        }
        const trimmedDocstring = docstring.trim();
        // Check for common docstring formats
        const hasProperFormat = this.checkDocstringFormat(trimmedDocstring, language);
        if (!hasProperFormat) {
            issues.push({
                type: 'poor-quality',
                message: 'Docstring does not follow standard format',
                suggestion: this.getFormatSuggestion(language),
                confidence: 0.7,
            });
        }
        // Check for parameters documentation
        if (element.parameters && element.parameters.length > 0) {
            const missingParams = this.checkMissingParameters(docstring, element.parameters);
            missingParams.forEach(param => {
                issues.push({
                    type: 'incomplete',
                    message: `Missing documentation for parameter: ${param}`,
                    confidence: 0.9,
                });
            });
        }
        // Check for return value documentation
        if (element.hasReturnValue && !this.hasReturnDocumentation(docstring)) {
            issues.push({
                type: 'incomplete',
                message: 'Missing return value documentation',
                confidence: 0.8,
            });
        }
        // Check for examples
        if (!this.hasExamples(docstring)) {
            issues.push({
                type: 'suggestion',
                message: 'Consider adding usage examples',
                confidence: 0.6,
            });
        }
        return {
            valid: issues.length === 0,
            issues: issues,
        };
    }
    checkDocstringFormat(docstring, language) {
        // Check for common docstring formats
        if (language === 'python') {
            // Check for Google, NumPy, or reStructuredText style
            return (docstring.includes('Args:') ||
                docstring.includes('Parameters:') ||
                docstring.includes(':param'));
        }
        else if (language === 'javascript' || language === 'typescript') {
            // Check for JSDoc style
            return (docstring.includes('@param') ||
                docstring.includes('@returns') ||
                docstring.includes('@example'));
        }
        // Default: at least 3 lines or contains description
        return docstring.split('\n').length >= 3 || docstring.length > 50;
    }
    getFormatSuggestion(language) {
        switch (language) {
            case 'python':
                return 'Use Google style: """Description. Args: param: description. Returns: description."""';
            case 'javascript':
            case 'typescript':
                return 'Use JSDoc style: /** Description. @param {type} name - description. @returns {type} description. */';
            default:
                return 'Include description, parameters, and return value documentation.';
        }
    }
    checkMissingParameters(docstring, parameters) {
        const missing = [];
        parameters.forEach(param => {
            const paramPattern = new RegExp(`@param.*${param}\\b|\\b${param}\\s*:`, 'i');
            if (!paramPattern.test(docstring)) {
                missing.push(param);
            }
        });
        return missing;
    }
    hasReturnDocumentation(docstring) {
        return /@returns?|Returns?:|:return/.test(docstring);
    }
    hasExamples(docstring) {
        return /@example|Examples?:|>>>|```/.test(docstring);
    }
}
class EnhancedDocumentationAgent extends EnhancedBaseAgent_1.EnhancedBaseAgent {
    documentationRules;
    commentAnalyzer;
    docstringValidator;
    constructor() {
        // Remove unused context parameter
        super('Documentation', 'Intelligent documentation analysis and improvement suggestions', [
            'docstring-analysis',
            'comment-quality',
            'api-documentation',
            'readability-metrics',
            'documentation-generation',
        ]);
        this.documentationRules = [];
        this.commentAnalyzer = new CommentAnalyzer();
        this.docstringValidator = new DocstringValidator();
        this.initializeDocumentationRules();
    }
    initializeDocumentationRules() {
        this.documentationRules = [
            {
                name: 'Function Documentation',
                description: 'All public functions must have docstrings',
                severity: 'warning',
                appliesTo: ['function', 'method'],
            },
            {
                name: 'Parameter Documentation',
                description: 'All function parameters must be documented',
                severity: 'warning',
                appliesTo: ['function', 'method'],
            },
            {
                name: 'Return Value Documentation',
                description: 'Return values must be documented',
                severity: 'warning',
                appliesTo: ['function', 'method'],
            },
            {
                name: 'Class Documentation',
                description: 'All public classes must have docstrings',
                severity: 'warning',
                appliesTo: ['class', 'interface'],
            },
            {
                name: 'Type Documentation',
                description: 'Complex types should be documented',
                severity: 'suggestion',
                appliesTo: ['type', 'interface'],
            },
            {
                name: 'Comment Quality',
                description: 'Comments should be clear, concise, and up-to-date',
                severity: 'suggestion',
                appliesTo: ['all'],
            },
        ];
    }
    async analyze(filePath, content, context) {
        const startTime = Date.now();
        const language = this.detectLanguage(filePath);
        // Multi-faceted documentation analysis
        const analyses = [
            () => this.analyzeDocstringCoverage(filePath, content, language),
            () => this.analyzeCommentQuality(content),
            () => this.analyzeAPIDocumentation(filePath, content),
            () => this.analyzeReadability(content),
            () => this.analyzeDocumentationConsistency(content),
        ];
        const allIssues = [];
        for (const analysis of analyses) {
            try {
                const issues = await analysis();
                allIssues.push(...issues);
            }
            catch (error) {
                console.warn(`Documentation analysis stage failed:`, error);
            }
        }
        // AI analysis for complex documentation scenarios
        let aiResult = { issues: [], summary: '', metrics: {} };
        if (this.needsAIDocumentationAnalysis(content, allIssues)) {
            aiResult = await this.aiDocumentationAnalysis(filePath, content, context);
        }
        const mergedIssues = this.mergeIssues([...allIssues, ...aiResult.issues]);
        // Calculate documentation metrics
        const metrics = this.calculateDocumentationMetrics(content, mergedIssues);
        return {
            agent: this.name,
            issues: mergedIssues,
            summary: aiResult.summary || this.generateDocumentationSummary(metrics),
            metrics: {
                ...metrics,
                ...aiResult.metrics,
            },
            insights: this.generateDocumentationInsights(mergedIssues, metrics),
            timeSpent: Date.now() - startTime,
        };
    }
    async analyzeDocstringCoverage(filePath, content, language) {
        const issues = [];
        try {
            const ast = await this.parseToAST(filePath, content);
            const publicElements = this.extractPublicElements(ast);
            publicElements.forEach(element => {
                // Check if element needs documentation based on rules
                const applicableRules = this.documentationRules.filter(rule => rule.appliesTo.includes('all') || rule.appliesTo.includes(element.type));
                applicableRules.forEach(rule => {
                    const hasDocstring = this.hasDocstring(element, content, language);
                    const hasProperDocumentation = this.hasProperDocumentation(element, content, language);
                    if (!hasDocstring && rule.severity !== 'info') {
                        issues.push({
                            id: `missing-doc-${element.type}-${element.name}`,
                            type: rule.severity === 'warning' ? 'warning' : 'suggestion',
                            message: `${element.type} "${element.name}" is missing documentation (${rule.name})`,
                            line: element.line,
                            codeSnippet: element.signature,
                            suggestion: this.generateDocstringSuggestion(element, language),
                            fix: this.createDocstringFix(element, content, language),
                            confidence: 0.9,
                            tags: ['docstring', 'documentation', element.type, 'missing'],
                        });
                    }
                    else if (hasDocstring && !hasProperDocumentation) {
                        issues.push({
                            id: `incomplete-doc-${element.type}-${element.name}`,
                            type: 'suggestion',
                            message: `${element.type} "${element.name}" has incomplete documentation`,
                            line: element.line,
                            suggestion: 'Add parameter and return value documentation.',
                            confidence: 0.7,
                            tags: ['docstring', 'documentation', element.type, 'incomplete'],
                        });
                    }
                });
            });
            // Calculate coverage statistics
            const coverage = this.calculateCoverage(publicElements, content, language);
            if (coverage < 0.8) {
                issues.push({
                    id: 'low-doc-coverage',
                    type: 'warning',
                    message: `Low documentation coverage: ${Math.round(coverage * 100)}%`,
                    suggestion: `Aim for at least 80% documentation coverage for public API elements.`,
                    confidence: 0.85,
                    tags: ['coverage', 'documentation', 'metrics'],
                });
            }
        }
        catch (error) {
            console.warn(`Docstring analysis failed:`, error);
        }
        return issues;
    }
    async analyzeCommentQuality(content) {
        // Use the CommentAnalyzer to analyze comment quality
        const commentIssues = this.commentAnalyzer.analyze(content);
        return commentIssues.map(issue => ({
            id: `comment-${issue.type}-${issue.line}`,
            type: issue.type === 'commented-code' ? 'warning' : 'suggestion',
            message: issue.message,
            line: issue.line,
            confidence: issue.confidence || 0.7,
            tags: ['comment', 'quality', issue.type],
        }));
    }
    async analyzeAPIDocumentation(filePath, content) {
        const issues = [];
        // Check for API endpoint documentation (for web frameworks)
        if (this.isAPIEndpointFile(filePath, content)) {
            const endpoints = this.extractAPIEndpoints(content);
            endpoints.forEach((endpoint) => {
                const hasDocumentation = this.hasAPIDocumentation(endpoint, content);
                if (!hasDocumentation) {
                    issues.push({
                        id: `missing-api-doc-${endpoint.method}-${endpoint.path}`,
                        type: 'warning',
                        message: `API endpoint ${endpoint.method} ${endpoint.path} is not documented`,
                        line: endpoint.line,
                        codeSnippet: endpoint.signature,
                        suggestion: this.generateAPIDocumentationSuggestion(endpoint),
                        confidence: 0.9,
                        tags: ['api', 'documentation', 'endpoint', 'missing'],
                    });
                }
                else {
                    // Validate API documentation quality
                    const validation = this.validateAPIDocumentation();
                    validation.issues.forEach((issue) => {
                        issues.push({
                            id: `api-doc-quality-${endpoint.method}-${endpoint.path}-${issue.type}`,
                            type: 'suggestion',
                            message: issue.message,
                            line: endpoint.line,
                            suggestion: issue.suggestion,
                            confidence: issue.confidence || 0.7,
                            tags: ['api', 'documentation', 'quality', issue.type],
                        });
                    });
                }
            });
        }
        // Check for exported/Public API documentation
        const exportedElements = this.extractExportedElements(content);
        exportedElements.forEach((element) => {
            if (!this.hasDocumentation(element, content, this.detectLanguage(filePath))) {
                issues.push({
                    id: `missing-export-doc-${element.name}`,
                    type: 'warning',
                    message: `Exported ${element.type} "${element.name}" is not documented`,
                    line: element.line,
                    suggestion: 'Add documentation for exported elements as they are part of the public API.',
                    confidence: 0.85,
                    tags: ['export', 'api', 'documentation', 'missing'],
                });
            }
        });
        return issues;
    }
    async analyzeReadability(content) {
        const issues = [];
        const lines = content.split('\n');
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            // Check line length
            if (line.length > 100) {
                issues.push({
                    id: `line-too-long-${i}`,
                    type: 'suggestion',
                    message: `Line ${i + 1} is too long (${line.length} characters)`,
                    line: i + 1,
                    suggestion: 'Break long lines into multiple lines for better readability',
                    confidence: 0.8,
                    tags: ['readability', 'line-length', 'style'],
                });
            }
        }
        return issues;
    }
    async analyzeDocumentationConsistency(content) {
        const issues = [];
        // Check for consistent documentation format
        const docBlocks = this.extractAllDocBlocks(content);
        const formats = new Set();
        docBlocks.forEach(doc => {
            formats.add(doc.format);
        });
        if (formats.size > 1) {
            issues.push({
                id: 'inconsistent-doc-format',
                type: 'suggestion',
                message: `Inconsistent documentation formats found (${formats.size} different formats)`,
                suggestion: 'Use a consistent documentation format throughout the codebase.',
                confidence: 0.7,
                tags: ['consistency', 'documentation', 'style'],
            });
        }
        return issues;
    }
    async aiDocumentationAnalysis(filePath, content, context) {
        const prompt = this.buildDocumentationAIPrompt(filePath, content, context);
        const systemInstruction = `You are a technical writing and documentation expert.
You specialize in creating clear, concise, and useful documentation for developers.

DOCUMENTATION PRINCIPLES:
1. Good documentation explains WHY, not just WHAT
2. Documentation should be accurate, complete, and up-to-date
3. Different audiences need different levels of detail
4. Examples are more valuable than descriptions alone
5. Documentation should be findable and searchable

RESPONSE FORMAT: JSON with:
- issues: Documentation gaps with specific suggestions
- summary: Overall documentation quality assessment
- metrics: Readability scores, completeness metrics
- insights: Strategic documentation improvements

Focus on:
1. API documentation completeness and clarity
2. Usage examples and edge cases
3. Error handling documentation
4. Performance considerations
5. Security implications
6. Migration/upgrade instructions if applicable

Provide concrete examples of improved documentation.`;
        const response = await this.callGemini(prompt, systemInstruction);
        return this.parseEnhancedResponse(response);
    }
    buildDocumentationAIPrompt(filePath, content, context) {
        const language = this.detectLanguage(filePath);
        const fileType = this.getFileType(filePath);
        const existingDocs = this.extractExistingDocumentation(content);
        return `DOCUMENTATION REVIEW AND IMPROVEMENT

File Context:
- Type: ${fileType}
- Purpose: ${this.estimateFilePurpose(content)}
- Language: ${language}
- Audience: ${this.estimateAudience(context)}

Existing Documentation:
${existingDocs.length > 0 ? existingDocs.map(d => `\`\`\`\n${d}\n\`\`\``).join('\n') : 'No existing documentation found'}

CODE TO DOCUMENT:
\`\`\`${language}
${content}
\`\`\`

DOCUMENTATION ANALYSIS REQUEST:

1. API DOCUMENTATION:
   - Complete function/method signatures with parameters
   - Return values and their meaning
   - Exceptions and error conditions
   - Side effects and performance characteristics
   - Thread safety and concurrency considerations

2. USAGE EXAMPLES:
   - Basic usage examples
   - Advanced use cases
   - Common pitfalls and how to avoid them
   - Integration examples with other components

3. CONCEPTUAL DOCUMENTATION:
   - Architecture and design decisions
   - Data flow and state management
   - Configuration options and their effects
   - Extension points and customization

4. MAINTENANCE DOCUMENTATION:
   - Testing strategies
   - Debugging tips and common issues
   - Performance tuning guidance
   - Security considerations
   - Deprecation and migration plans

5. READABILITY IMPROVEMENTS:
   - Clarify ambiguous documentation
   - Add missing context
   - Improve terminology consistency
   - Add cross-references to related documentation

Provide specific documentation improvements with:
- Before/after examples
- Reasoning for changes
- Target audience considerations
- Consistency with existing documentation style`;
    }
    // Helper methods implementation
    async parseToAST(filePath, content) {
        const language = this.detectLanguage(filePath);
        try {
            // Simple AST-like structure
            return {
                type: 'program',
                language: language,
                content: content,
                lines: content.split('\n'),
                elements: this.extractCodeElements(content),
            };
        }
        catch (error) {
            console.warn(`Failed to parse ${filePath} to AST:`, error);
            return {
                type: 'error',
                content: content,
                lines: content.split('\n'),
                error: String(error),
            };
        }
    }
    extractCodeElements(content) {
        const elements = [];
        const lines = content.split('\n');
        // Simple regex-based element extraction
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            // Extract functions
            const functionMatch = line.match(/(?:function|const|let|var)\s+(\w+)\s*=\s*(?:async\s*)?\(([^)]*)\)\s*=>|function\s+(\w+)\s*\(([^)]*)\)/);
            if (functionMatch) {
                const name = functionMatch[1] || functionMatch[3];
                const params = (functionMatch[2] || functionMatch[4] || '')
                    .split(',')
                    .map(p => p.trim())
                    .filter(p => p);
                elements.push({
                    type: 'function',
                    name: name,
                    parameters: params,
                    line: i + 1,
                    signature: line.trim(),
                    isPublic: !name.startsWith('_'),
                });
            }
            // Extract classes
            const classMatch = line.match(/class\s+(\w+)/);
            if (classMatch) {
                elements.push({
                    type: 'class',
                    name: classMatch[1],
                    line: i + 1,
                    signature: line.trim(),
                    isPublic: !classMatch[1].startsWith('_'),
                });
            }
            // Extract methods in classes
            if (line.match(/\w+\s*\([^)]*\)\s*\{/) && i > 0 && lines[i - 1].includes('class')) {
                const methodMatch = line.match(/(\w+)\s*\(([^)]*)\)/);
                if (methodMatch) {
                    elements.push({
                        type: 'method',
                        name: methodMatch[1],
                        parameters: methodMatch[2]
                            .split(',')
                            .map(p => p.trim())
                            .filter(p => p),
                        line: i + 1,
                        signature: line.trim(),
                        isPublic: !methodMatch[1].startsWith('_'),
                    });
                }
            }
        }
        return elements;
    }
    extractPublicElements(ast) {
        if (!ast.elements || !Array.isArray(ast.elements)) {
            return [];
        }
        // Filter for public elements (not starting with underscore)
        return ast.elements.filter((element) => element.isPublic !== false && !element.name?.startsWith('_'));
    }
    hasDocstring(element, content, language) {
        const lines = content.split('\n');
        const elementLine = element.line - 1;
        // Check lines before the element for docstring/comments
        for (let i = Math.max(0, elementLine - 5); i < elementLine; i++) {
            const line = lines[i].trim();
            // Check for docstring patterns
            if (language === 'python') {
                if (line.startsWith('"""') || line.startsWith("'''")) {
                    return true;
                }
            }
            else if (language === 'javascript' || language === 'typescript') {
                if (line.startsWith('/**')) {
                    return true;
                }
                else if (line.startsWith('//') && lines[i + 1]?.trim().startsWith('*')) {
                    return true;
                }
            }
            else if (line.startsWith('//') || line.startsWith('/*') || line.startsWith('*')) {
                // Generic comment check
                return true;
            }
        }
        return false;
    }
    hasProperDocumentation(element, content, language) {
        const lines = content.split('\n');
        const elementLine = element.line - 1;
        // Find the documentation block
        let docStart = -1;
        for (let i = Math.max(0, elementLine - 1); i >= 0; i--) {
            const line = lines[i].trim();
            if (language === 'python') {
                if (line.startsWith('"""') || line.startsWith("'''")) {
                    docStart = i;
                    break;
                }
            }
            else if (language === 'javascript' || language === 'typescript') {
                if (line.startsWith('/**')) {
                    docStart = i;
                    break;
                }
            }
            else if (line.startsWith('//') || line.startsWith('/*')) {
                docStart = i;
                break;
            }
            // Stop if we hit non-comment code
            if (line.length > 0 &&
                !line.startsWith('//') &&
                !line.startsWith('/*') &&
                !line.startsWith('*')) {
                break;
            }
        }
        if (docStart === -1)
            return false;
        // Extract docstring
        const docLines = [];
        for (let i = docStart; i < elementLine; i++) {
            docLines.push(lines[i]);
        }
        const docstring = docLines.join('\n');
        // Validate with DocstringValidator
        const validation = this.docstringValidator.validate(docstring, element, language);
        return validation.valid;
    }
    generateDocstringSuggestion(element, language) {
        const paramList = element.parameters && element.parameters.length > 0
            ? element.parameters.map((p) => `\n * @param {type} ${p} - description`).join('')
            : '';
        const returnDoc = element.type === 'function' || element.type === 'method'
            ? '\n * @returns {type} description'
            : '';
        switch (language) {
            case 'python':
                return `Add a docstring:\n"""\nDescription of ${element.name}\n\nArgs:${paramList.replace(/@param {type}/g, '')}\nReturns:${returnDoc.replace('@returns', '')}\n"""`;
            case 'javascript':
            case 'typescript':
                return `Add JSDoc:\n/**\n * Description of ${element.name}.${paramList}${returnDoc}\n */`;
            default:
                return `Add documentation for ${element.type} "${element.name}"`;
        }
    }
    createDocstringFix(element, content, language) {
        const lines = content.split('\n');
        const insertLine = element.line - 1;
        const docstring = this.generateDocstringSuggestion(element, language);
        const docLines = docstring.split('\n');
        // Find the exact indentation
        const elementLine = lines[insertLine];
        const indentation = elementLine.match(/^\s*/)?.[0] || '';
        const indentedDocstring = docLines.map(line => indentation + line).join('\n');
        return {
            range: [insertLine, 0, insertLine, 0],
            replacement: indentedDocstring + '\n' + indentation,
        };
    }
    calculateCoverage(publicElements, content, language) {
        if (publicElements.length === 0)
            return 1.0;
        const documentedElements = publicElements.filter(element => this.hasDocstring(element, content, language)).length;
        return documentedElements / publicElements.length;
    }
    isAPIEndpointFile(filePath, content) {
        const fileName = filePath.toLowerCase();
        const contentLower = content.toLowerCase();
        return (fileName.includes('route') ||
            fileName.includes('controller') ||
            fileName.includes('api') ||
            contentLower.includes('router.') ||
            contentLower.includes('app.get') ||
            contentLower.includes('app.post') ||
            contentLower.includes('@get') ||
            contentLower.includes('@post'));
    }
    extractAPIEndpoints(content) {
        const endpoints = [];
        const lines = content.split('\n');
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            // Check for common web framework patterns
            const patterns = [
                {
                    regex: /app\.(get|post|put|delete|patch)\(['"`]([^'"`]+)['"`]/,
                    method: '$1',
                    path: '$2',
                },
                {
                    regex: /router\.(get|post|put|delete|patch)\(['"`]([^'"`]+)['"`]/,
                    method: '$1',
                    path: '$2',
                },
                { regex: /@(Get|Post|Put|Delete|Patch)\(['"`]([^'"`]+)['"`]/, method: '$1', path: '$2' },
            ];
            patterns.forEach(pattern => {
                const match = line.match(pattern.regex);
                if (match) {
                    endpoints.push({
                        method: match[1] || match[2], // Adjust based on regex group
                        path: match[2] || match[3],
                        line: i + 1,
                        signature: line.trim(),
                    });
                }
            });
        }
        return endpoints;
    }
    hasAPIDocumentation(endpoint, content) {
        const lines = content.split('\n');
        const endpointLine = endpoint.line - 1;
        // Check lines before the endpoint for documentation
        for (let i = Math.max(0, endpointLine - 5); i < endpointLine; i++) {
            const line = lines[i].trim();
            if (line.startsWith('//') || line.startsWith('/*') || line.startsWith('*')) {
                // Check if documentation mentions the endpoint
                if (line.toLowerCase().includes(endpoint.method) ||
                    line.includes(endpoint.path) ||
                    line.includes('@swagger') ||
                    line.includes('@api')) {
                    return true;
                }
            }
        }
        return false;
    }
    generateAPIDocumentationSuggestion(endpoint) {
        return `Add API documentation for ${endpoint.method.toUpperCase()} ${endpoint.path}\nInclude:\n- Description\n- Parameters\n- Request body schema\n- Response schema\n- Status codes\n- Authentication requirements`;
    }
    validateAPIDocumentation() {
        const issues = [];
        // This would be more comprehensive in a real implementation
        return {
            valid: issues.length === 0,
            issues: issues,
        };
    }
    extractExportedElements(content) {
        const elements = [];
        const lines = content.split('\n');
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            // Check for export statements
            if (line.includes('export')) {
                // Extract function/class name from export
                const exportMatch = line.match(/export\s+(?:default\s+)?(?:function|class|const|let|var)?\s*(\w+)/);
                if (exportMatch) {
                    elements.push({
                        type: 'exported',
                        name: exportMatch[1],
                        line: i + 1,
                        signature: line.trim(),
                    });
                }
            }
        }
        return elements;
    }
    hasDocumentation(element, content, language) {
        return this.hasDocstring(element, content, language);
    }
    extractAllDocBlocks(content) {
        const docBlocks = [];
        const lines = content.split('\n');
        let inDocBlock = false;
        let currentBlock = [];
        let startLine = 0;
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (line.trim().startsWith('/**') && !inDocBlock) {
                inDocBlock = true;
                currentBlock = [line];
                startLine = i;
            }
            else if (inDocBlock && line.trim().startsWith('*/')) {
                currentBlock.push(line);
                inDocBlock = false;
                // Determine format
                const blockText = currentBlock.join('\n');
                const format = this.determineDocstringFormat(blockText);
                docBlocks.push({
                    text: blockText,
                    format: format,
                    startLine: startLine + 1,
                    endLine: i + 1,
                });
            }
            else if (inDocBlock) {
                currentBlock.push(line);
            }
        }
        return docBlocks;
    }
    determineDocstringFormat(docstring) {
        if (docstring.includes('@param'))
            return 'jsdoc';
        if (docstring.includes('Args:'))
            return 'google';
        if (docstring.includes('Parameters:'))
            return 'numpy';
        if (docstring.includes(':param'))
            return 'restructured';
        return 'unknown';
    }
    extractExistingDocumentation(content) {
        const docBlocks = [];
        const lines = content.split('\n');
        let inDocBlock = false;
        let currentBlock = [];
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (line.trim().startsWith('/**') && !inDocBlock) {
                inDocBlock = true;
                currentBlock = [line];
            }
            else if (inDocBlock && line.trim().startsWith('*/')) {
                currentBlock.push(line);
                inDocBlock = false;
                docBlocks.push(currentBlock.join('\n'));
            }
            else if (inDocBlock) {
                currentBlock.push(line);
            }
            else if (line.trim().startsWith('//') && line.trim().length > 5) {
                docBlocks.push(line);
            }
        }
        return docBlocks;
    }
    estimateFilePurpose(content) {
        const contentLower = content.toLowerCase();
        if (contentLower.includes('router') || contentLower.includes('route'))
            return 'API Routes';
        if (contentLower.includes('controller'))
            return 'Controller';
        if (contentLower.includes('service'))
            return 'Service Layer';
        if (contentLower.includes('model') || contentLower.includes('schema'))
            return 'Data Model';
        if (contentLower.includes('util') || contentLower.includes('helper'))
            return 'Utility';
        if (contentLower.includes('config') || contentLower.includes('setting'))
            return 'Configuration';
        if (contentLower.includes('test') || contentLower.includes('spec'))
            return 'Test';
        return 'General Purpose';
    }
    estimateAudience(context) {
        if (!context || typeof context !== 'object')
            return 'Developers';
        if (context.projectType === 'library' || context.projectType === 'sdk') {
            return 'API Consumers';
        }
        else if (context.projectType === 'application') {
            return 'Internal Developers';
        }
        return 'Developers';
    }
    needsAIDocumentationAnalysis(content, localIssues) {
        const isComplexFile = content.length > 1000;
        const hasManyIssues = localIssues.length > 10;
        const hasAPIEndpoints = this.isAPIEndpointFile('', content);
        return isComplexFile || hasManyIssues || hasAPIEndpoints;
    }
    calculateDocumentationMetrics(content, issues) {
        const lines = content.split('\n');
        const totalLines = lines.length;
        // Count comment lines
        const commentLines = lines.filter(line => {
            const trimmed = line.trim();
            return (trimmed.startsWith('//') ||
                trimmed.startsWith('/*') ||
                trimmed.startsWith('* ') ||
                trimmed.startsWith('*/'));
        }).length;
        // Count documentation-specific issues
        const missingDocIssues = issues.filter(i => i.tags?.includes('missing')).length;
        const incompleteDocIssues = issues.filter(i => i.tags?.includes('incomplete')).length;
        const qualityIssues = issues.filter(i => i.tags?.includes('quality')).length;
        // Calculate comment density
        const commentDensity = totalLines > 0 ? commentLines / totalLines : 0;
        // Extract public elements for coverage calculation
        const ast = this.parseToAST('', content);
        const publicElements = this.extractPublicElements(ast);
        const documentedElements = publicElements.filter((element) => this.hasDocstring(element, content, this.detectLanguage(''))).length;
        const coverage = publicElements.length > 0 ? documentedElements / publicElements.length : 1.0;
        // Calculate documentation quality score (0-100)
        let qualityScore = 100;
        qualityScore -= missingDocIssues * 10;
        qualityScore -= incompleteDocIssues * 5;
        qualityScore -= qualityIssues * 3;
        qualityScore += Math.min(30, coverage * 30); // Add up to 30 points for coverage
        // Ensure score stays in range
        qualityScore = Math.max(0, Math.min(100, qualityScore));
        return {
            totalLines: totalLines,
            commentLines: commentLines,
            commentDensity: Math.round(commentDensity * 100),
            publicElements: publicElements.length,
            documentedElements: documentedElements,
            coverage: Math.round(coverage * 100),
            missingDocs: missingDocIssues,
            incompleteDocs: incompleteDocIssues,
            qualityIssues: qualityIssues,
            qualityScore: Math.round(qualityScore),
            readabilityScore: this.calculateReadabilityScore(content),
        };
    }
    calculateReadabilityScore(content) {
        const lines = content.split('\n');
        let score = 100;
        // Deduct for long lines
        lines.forEach(line => {
            if (line.length > 120)
                score -= 5;
            else if (line.length > 100)
                score -= 2;
        });
        // Deduct for complex nested structures
        let nestingLevel = 0;
        lines.forEach(line => {
            const openBraces = (line.match(/{/g) || []).length;
            const closeBraces = (line.match(/}/g) || []).length;
            nestingLevel += openBraces - closeBraces;
            if (nestingLevel > 3)
                score -= 3;
            else if (nestingLevel > 2)
                score -= 1;
        });
        return Math.max(0, Math.min(100, score));
    }
    generateDocumentationSummary(metrics) {
        const coverage = metrics.coverage || 0;
        const qualityScore = metrics.qualityScore || 0;
        const missingDocs = metrics.missingDocs || 0;
        let summary = `Documentation analysis complete. `;
        if (coverage >= 80) {
            summary += `Excellent documentation coverage (${coverage}%). `;
        }
        else if (coverage >= 60) {
            summary += `Good documentation coverage (${coverage}%). `;
        }
        else if (coverage >= 40) {
            summary += `Moderate documentation coverage (${coverage}%). `;
        }
        else {
            summary += `Poor documentation coverage (${coverage}%). `;
        }
        if (missingDocs > 0) {
            summary += `Found ${missingDocs} missing documentation item${missingDocs > 1 ? 's' : ''}. `;
        }
        summary += `Overall documentation quality score: ${qualityScore}/100.`;
        return summary;
    }
    generateDocumentationInsights(issues, metrics) {
        const insights = [];
        const missingDocs = issues.filter(i => i.tags?.includes('missing')).length;
        const incompleteDocs = issues.filter(i => i.tags?.includes('incomplete')).length;
        const apiDocs = issues.filter(i => i.tags?.includes('api')).length;
        const coverage = metrics.coverage || 0;
        if (missingDocs > 0) {
            insights.push(`📝 ${missingDocs} missing documentation item${missingDocs > 1 ? 's' : ''} - add docstrings for public API`);
        }
        if (incompleteDocs > 0) {
            insights.push(`🔍 ${incompleteDocs} incomplete documentation item${incompleteDocs > 1 ? 's' : ''} - add parameter and return value documentation`);
        }
        if (apiDocs > 0) {
            insights.push(`🌐 ${apiDocs} API documentation issue${apiDocs > 1 ? 's' : ''} - ensure endpoints are properly documented`);
        }
        if (coverage < 50) {
            insights.push(`📉 Low documentation coverage (${coverage}%) - focus on public API first`);
        }
        else if (coverage > 90) {
            insights.push(`📈 Excellent documentation coverage (${coverage}%) - maintain this standard`);
        }
        const commentDensity = metrics.commentDensity || 0;
        if (commentDensity < 10) {
            insights.push(`💬 Low comment density (${commentDensity}%) - consider adding more inline comments`);
        }
        else if (commentDensity > 30) {
            insights.push(`💬 High comment density (${commentDensity}%) - ensure comments are valuable, not verbose`);
        }
        return insights.slice(0, 5);
    }
    getFileType(filePath) {
        const fileName = filePath.toLowerCase();
        if (fileName.includes('test') || fileName.includes('spec'))
            return 'Test';
        if (fileName.includes('config'))
            return 'Configuration';
        if (fileName.includes('api') || fileName.includes('route'))
            return 'API';
        if (fileName.includes('service'))
            return 'Service';
        if (fileName.includes('model') || fileName.includes('entity'))
            return 'Data Model';
        if (fileName.includes('util') || fileName.includes('helper'))
            return 'Utility';
        return 'Source Code';
    }
}
exports.EnhancedDocumentationAgent = EnhancedDocumentationAgent;
//# sourceMappingURL=EnhancedDocumentationAgent.js.map