"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PriorityCalculator = exports.ConflictResolver = exports.DocstringValidator = exports.CommentAnalyzer = exports.ComplexityAnalyzer = exports.DataFlowAnalyzer = exports.CohesionCouplingAnalyzer = exports.DependencyAnalyzer = void 0;
// src\agents\helperClasses.ts
class DependencyAnalyzer {
    analyze(ast, filePath) {
        const dependencies = {};
        if (!ast)
            return dependencies;
        // Extract imports and requires
        this.traverseAST(ast, (node) => {
            if (node.type === 'ImportDeclaration') {
                const source = node.source?.value;
                if (source && !source.startsWith('.') && !source.startsWith('/')) {
                    if (!dependencies[filePath]) {
                        dependencies[filePath] = [];
                    }
                    dependencies[filePath].push(source);
                }
            }
            else if (node.type === 'CallExpression' &&
                node.callee?.name === 'require' &&
                node.arguments[0]?.type === 'StringLiteral') {
                const source = node.arguments[0].value;
                if (source && !source.startsWith('.') && !source.startsWith('/')) {
                    if (!dependencies[filePath]) {
                        dependencies[filePath] = [];
                    }
                    dependencies[filePath].push(source);
                }
            }
        });
        return dependencies;
    }
    traverseAST(node, callback) {
        if (!node || typeof node !== 'object')
            return;
        callback(node);
        for (const key in node) {
            if (node[key] && typeof node[key] === 'object') {
                if (Array.isArray(node[key])) {
                    node[key].forEach((child) => {
                        this.traverseAST(child, callback);
                    });
                }
                else {
                    this.traverseAST(node[key], callback);
                }
            }
        }
    }
}
exports.DependencyAnalyzer = DependencyAnalyzer;
class CohesionCouplingAnalyzer {
    analyzeCohesion(ast) {
        const results = [];
        if (!ast)
            return results;
        this.traverseAST(ast, (node) => {
            if (node.type === 'FunctionDeclaration' ||
                node.type === 'FunctionExpression' ||
                node.type === 'MethodDefinition') {
                const name = node.id?.name || node.key?.name || 'anonymous';
                const line = node.loc?.start?.line || 1;
                const type = node.type === 'MethodDefinition' ? 'method' : 'function';
                const cohesion = this.calculateCohesion(node);
                results.push({
                    name,
                    type,
                    cohesion,
                    line,
                });
            }
        });
        return results;
    }
    analyzeCoupling(ast) {
        const results = [];
        if (!ast)
            return results;
        let currentFunction = '';
        const externalDependencies = new Set();
        this.traverseAST(ast, (node) => {
            if (node.type === 'FunctionDeclaration' || node.type === 'FunctionExpression') {
                currentFunction = node.id?.name || 'anonymous';
                externalDependencies.clear();
            }
            if (currentFunction) {
                if (node.type === 'Identifier' &&
                    node.name !== currentFunction &&
                    node.name !== 'this' &&
                    node.name !== 'arguments') {
                    externalDependencies.add(node.name);
                }
                if (node.type === 'MemberExpression' &&
                    node.object.type === 'Identifier' &&
                    node.object.name !== currentFunction &&
                    node.object.name !== 'this') {
                    externalDependencies.add(node.object.name);
                }
                if (node.type === 'CallExpression' &&
                    node.callee.type === 'Identifier' &&
                    node.callee.name !== currentFunction) {
                    externalDependencies.add(node.callee.name);
                }
            }
            if (node.type === 'ReturnStatement' && currentFunction && externalDependencies.size > 0) {
                results.push({
                    from: currentFunction,
                    to: Array.from(externalDependencies).join(', '),
                    coupling: externalDependencies.size / 10,
                });
            }
        });
        return results;
    }
    calculateCohesion(node) {
        if (!node)
            return 0.5;
        let statements = 0;
        let variables = new Set();
        let operations = 0;
        this.traverseAST(node, (child) => {
            if (child.type === 'VariableDeclaration' ||
                child.type === 'AssignmentExpression' ||
                child.type === 'Identifier') {
                const varName = this.extractVariableName(child);
                if (varName)
                    variables.add(varName);
            }
            if (child.type === 'ExpressionStatement' ||
                child.type === 'ReturnStatement' ||
                child.type === 'IfStatement' ||
                child.type === 'ForStatement' ||
                child.type === 'WhileStatement') {
                statements++;
            }
            if (child.type === 'BinaryExpression' ||
                child.type === 'UnaryExpression' ||
                child.type === 'CallExpression') {
                operations++;
            }
        });
        if (statements === 0)
            return 0.5;
        const cohesion = Math.min(1, (variables.size + operations) / (statements * 2));
        return cohesion;
    }
    extractVariableName(node) {
        if (node.type === 'Identifier') {
            return node.name;
        }
        else if (node.type === 'VariableDeclarator' && node.id.type === 'Identifier') {
            return node.id.name;
        }
        else if (node.type === 'AssignmentExpression' && node.left.type === 'Identifier') {
            return node.left.name;
        }
        return null;
    }
    traverseAST(node, callback) {
        if (!node || typeof node !== 'object')
            return;
        callback(node);
        for (const key in node) {
            if (node[key] && typeof node[key] === 'object') {
                if (Array.isArray(node[key])) {
                    node[key].forEach((child) => {
                        this.traverseAST(child, callback);
                    });
                }
                else {
                    this.traverseAST(node[key], callback);
                }
            }
        }
    }
}
exports.CohesionCouplingAnalyzer = CohesionCouplingAnalyzer;
class DataFlowAnalyzer {
    analyzeTaint(ast, inputSources, sensitiveSinks) {
        const results = [];
        if (!ast || !inputSources.length || !sensitiveSinks.length)
            return results;
        const taintedVariables = new Map();
        this.traverseAST(ast, (node) => {
            // Check for input sources
            for (const source of inputSources) {
                if (source.test && source.test(node)) {
                    const variable = this.extractVariableFromNode(node);
                    if (variable) {
                        taintedVariables.set(variable.name, {
                            source: source.type,
                            line: node.loc?.start?.line || 1,
                            type: source.type,
                            code: this.nodeToString(node),
                        });
                    }
                }
            }
            // Check for sensitive sinks
            for (const sink of sensitiveSinks) {
                if (sink.test && sink.test(node)) {
                    const variable = this.extractVariableFromSink(node);
                    if (variable && taintedVariables.has(variable.name)) {
                        const source = taintedVariables.get(variable.name);
                        results.push({
                            source: {
                                type: source.type,
                                line: source.line,
                                code: source.code,
                            },
                            sink: {
                                type: sink.type,
                                line: node.loc?.start?.line || 1,
                                code: this.nodeToString(node),
                            },
                            severity: this.calculateSeverity(source.type, sink.type),
                            confidence: this.calculateConfidence(node, variable),
                        });
                    }
                }
            }
        });
        return results;
    }
    extractVariableFromNode(node) {
        if (node.type === 'Identifier') {
            return { name: node.name, line: node.loc?.start?.line || 1 };
        }
        else if (node.type === 'VariableDeclarator' && node.id.type === 'Identifier') {
            return { name: node.id.name, line: node.loc?.start?.line || 1 };
        }
        else if (node.type === 'AssignmentExpression' && node.left.type === 'Identifier') {
            return { name: node.left.name, line: node.loc?.start?.line || 1 };
        }
        return null;
    }
    extractVariableFromSink(node) {
        if (node.type === 'CallExpression' && node.callee.type === 'Identifier') {
            return { name: node.callee.name, line: node.loc?.start?.line || 1 };
        }
        else if (node.type === 'MemberExpression' && node.object.type === 'Identifier') {
            return { name: node.object.name, line: node.loc?.start?.line || 1 };
        }
        return null;
    }
    nodeToString(node) {
        if (node.type === 'Identifier')
            return node.name;
        if (node.type === 'CallExpression') {
            return `${this.nodeToString(node.callee)}(${node.arguments.map(this.nodeToString).join(', ')})`;
        }
        return node.type;
    }
    calculateSeverity(sourceType, sinkType) {
        if (sourceType.includes('user') && sinkType.includes('exec'))
            return 'critical';
        if (sourceType.includes('file') && sinkType.includes('network'))
            return 'high';
        if (sourceType.includes('env') && sinkType.includes('log'))
            return 'medium';
        return 'low';
    }
    calculateConfidence(node, variable) {
        let confidence = 0.7;
        // Increase confidence based on direct usage
        if (node.type === 'CallExpression')
            confidence += 0.1;
        // Increase confidence based on complexity
        const linesBetween = Math.abs((node.loc?.start?.line || 1) - variable.line);
        if (linesBetween < 10)
            confidence += 0.1;
        if (linesBetween > 50)
            confidence -= 0.1;
        return Math.max(0.3, Math.min(0.9, confidence));
    }
    traverseAST(node, callback) {
        if (!node || typeof node !== 'object')
            return;
        callback(node);
        for (const key in node) {
            if (node[key] && typeof node[key] === 'object') {
                if (Array.isArray(node[key])) {
                    node[key].forEach((child) => {
                        this.traverseAST(child, callback);
                    });
                }
                else {
                    this.traverseAST(node[key], callback);
                }
            }
        }
    }
}
exports.DataFlowAnalyzer = DataFlowAnalyzer;
class ComplexityAnalyzer {
    analyzeTimeComplexity(func) {
        if (!func)
            return { bigO: 'O(1)', nestedLoops: 0, complexityScore: 0 };
        let nestedLoops = 0;
        let recursionDepth = 0;
        let hasExponential = false;
        this.traverseAST(func, (node) => {
            if (node.type === 'ForStatement' ||
                node.type === 'WhileStatement' ||
                node.type === 'DoWhileStatement') {
                nestedLoops++;
            }
            if (node.type === 'CallExpression' && node.callee.name === func.id?.name) {
                recursionDepth++;
            }
            if (node.type === 'BinaryExpression' && node.operator === '**') {
                hasExponential = true;
            }
        });
        let bigO = 'O(1)';
        if (nestedLoops >= 3)
            bigO = 'O(n³)';
        else if (nestedLoops === 2)
            bigO = 'O(n²)';
        else if (nestedLoops === 1)
            bigO = 'O(n)';
        else if (recursionDepth > 0)
            bigO = `O(2^n)`; // Simple assumption for recursion
        if (hasExponential)
            bigO = 'O(2^n)';
        const complexityScore = this.calculateComplexityScore(func);
        return { bigO, nestedLoops, complexityScore };
    }
    calculateComplexityScore(func) {
        let score = 0;
        let statementCount = 0;
        this.traverseAST(func, (node) => {
            statementCount++;
            if (node.type === 'IfStatement' ||
                node.type === 'SwitchStatement' ||
                node.type === 'ConditionalExpression') {
                score += 2;
            }
            else if (node.type === 'ForStatement' ||
                node.type === 'WhileStatement' ||
                node.type === 'DoWhileStatement') {
                score += 3;
            }
            else if (node.type === 'TryStatement') {
                score += 1;
            }
            else if (node.type === 'CallExpression') {
                score += 0.5;
            }
        });
        return score + statementCount * 0.1;
    }
    traverseAST(node, callback) {
        if (!node || typeof node !== 'object')
            return;
        callback(node);
        for (const key in node) {
            if (node[key] && typeof node[key] === 'object') {
                if (Array.isArray(node[key])) {
                    node[key].forEach((child) => {
                        this.traverseAST(child, callback);
                    });
                }
                else {
                    this.traverseAST(node[key], callback);
                }
            }
        }
    }
}
exports.ComplexityAnalyzer = ComplexityAnalyzer;
class CommentAnalyzer {
    analyzeComments(content, language) {
        const lines = content.split('\n');
        let commentLines = 0;
        let codeLines = 0;
        let docstringCount = 0;
        let functionCount = 0;
        const issues = [];
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i].trim();
            if (line.length === 0)
                continue;
            if (this.isComment(line, language)) {
                commentLines++;
                // Check for TODO/FIXME comments
                if (line.includes('TODO') || line.includes('FIXME')) {
                    issues.push({
                        type: 'suggestion',
                        message: `Found ${line.includes('TODO') ? 'TODO' : 'FIXME'} comment`,
                        line: i + 1,
                        suggestion: 'Address the TODO/FIXME comment or remove it',
                        confidence: 0.8,
                    });
                }
                // Check for outdated comments
                if (this.isOutdatedComment(line, i, lines)) {
                    issues.push({
                        type: 'warning',
                        message: 'Potentially outdated comment',
                        line: i + 1,
                        suggestion: 'Update comment to match current code implementation',
                        confidence: 0.6,
                    });
                }
            }
            else {
                codeLines++;
                // Check for missing docstrings
                if (this.isFunctionDefinition(line, language) && !this.hasDocstring(lines, i, language)) {
                    functionCount++;
                    if (i > 0 && !this.isComment(lines[i - 1].trim(), language)) {
                        docstringCount++;
                        issues.push({
                            type: 'suggestion',
                            message: 'Missing docstring for function',
                            line: i + 1,
                            suggestion: 'Add a docstring describing the function purpose, parameters, and return value',
                            confidence: 0.7,
                        });
                    }
                }
            }
        }
        const commentDensity = codeLines > 0 ? commentLines / codeLines : 0;
        const docstringCoverage = functionCount > 0 ? (functionCount - docstringCount) / functionCount : 1;
        return {
            commentDensity,
            docstringCoverage,
            issues,
        };
    }
    isComment(line, language) {
        if (language === 'javascript' || language === 'typescript') {
            return line.startsWith('//') || line.startsWith('/*') || line.includes('*/');
        }
        else if (language === 'python') {
            return line.startsWith('#') || line.startsWith('"""') || line.startsWith("'''");
        }
        else if (language === 'java' || language === 'c++' || language === 'csharp') {
            return line.startsWith('//') || line.startsWith('/*') || line.includes('*/');
        }
        return line.startsWith('//') || line.startsWith('#') || line.startsWith('/*');
    }
    isFunctionDefinition(line, language) {
        const funcPatterns = {
            javascript: /^(?:export\s+)?(?:async\s+)?function\s+\w+|const\s+\w+\s*=\s*(?:async\s+)?\(|let\s+\w+\s*=\s*(?:async\s+)?\(/,
            typescript: /^(?:export\s+)?(?:public\s+|private\s+|protected\s+)?(?:async\s+)?function\s+\w+|const\s+\w+\s*:\s*.*=\s*(?:async\s+)?\(/,
            python: /^def\s+\w+\s*\(|^async\s+def\s+\w+\s*\(/,
            java: /^(?:public|private|protected)\s+(?:static\s+)?(?:[\w<>]+\s+)?\w+\s*\(/,
            'c++': /^(?:[\w:]+\s+)?[\w:]+\s+\w+\s*\(/,
        };
        const pattern = funcPatterns[language] || funcPatterns['javascript'];
        return pattern.test(line);
    }
    hasDocstring(lines, currentLine, language) {
        if (currentLine <= 0)
            return false;
        const prevLine = lines[currentLine - 1].trim();
        if (language === 'python') {
            return prevLine.startsWith('"""') || prevLine.startsWith("'''") || prevLine.startsWith('#');
        }
        else if (language === 'javascript' || language === 'typescript') {
            return prevLine.startsWith('/**') || prevLine.startsWith('//');
        }
        return prevLine.startsWith('/**') || prevLine.startsWith('//') || prevLine.startsWith('#');
    }
    isOutdatedComment(line, lineIndex, lines) {
        const lowerLine = line.toLowerCase();
        // Check for common outdated patterns
        if (lowerLine.includes('old') ||
            lowerLine.includes('deprecated') ||
            lowerLine.includes('legacy') ||
            lowerLine.includes('remove this') ||
            lowerLine.includes('to be removed')) {
            return true;
        }
        // Check if comment mentions code that doesn't exist
        if (line.includes('function') || line.includes('method')) {
            const funcNameMatch = line.match(/(?:function|method)\s+(\w+)/i);
            if (funcNameMatch) {
                const funcName = funcNameMatch[1];
                const codeAfter = lines
                    .slice(lineIndex + 1, Math.min(lineIndex + 10, lines.length))
                    .join(' ');
                return !codeAfter.includes(funcName);
            }
        }
        return false;
    }
}
exports.CommentAnalyzer = CommentAnalyzer;
class DocstringValidator {
    validate(docstring, element, language) {
        const issues = [];
        const missingSections = [];
        if (!docstring || docstring.trim().length === 0) {
            issues.push({
                type: 'error',
                message: 'Missing documentation',
                suggestion: 'Add a docstring to describe the purpose of this element',
                confidence: 1.0,
            });
            missingSections.push('description');
            return { isValid: false, issues, missingSections };
        }
        // Check docstring format based on language
        if (language === 'python') {
            this.validatePythonDocstring(docstring, element, issues, missingSections);
        }
        else if (language === 'javascript' || language === 'typescript') {
            this.validateJSDoc(docstring, element, issues, missingSections);
        }
        else if (language === 'java') {
            this.validateJavaDoc(docstring, element, issues, missingSections);
        }
        else {
            this.validateGenericDocstring(docstring, element, issues, missingSections);
        }
        const isValid = issues.filter(issue => issue.type === 'error').length === 0;
        return { isValid, issues, missingSections };
    }
    validatePythonDocstring(docstring, element, issues, missingSections) {
        // Check for triple quotes
        if (!docstring.includes('"""') && !docstring.includes("'''")) {
            issues.push({
                type: 'warning',
                message: 'Docstring should use triple quotes',
                suggestion: 'Use """ or \'\'\' for Python docstrings',
                confidence: 0.8,
            });
        }
        // Check for common sections
        const sections = ['Parameters:', 'Returns:', 'Raises:', 'Examples:'];
        const docLower = docstring.toLowerCase();
        for (const section of sections) {
            const sectionLower = section.toLowerCase();
            if (!docLower.includes(sectionLower.slice(0, -1))) {
                missingSections.push(section.slice(0, -1));
            }
        }
        // Check parameter documentation if function has parameters
        if (element?.params && element.params.length > 0) {
            const paramNames = element.params.map((p) => p.name.toLowerCase());
            const documentedParams = new Set();
            // Extract param names from docstring
            const paramMatches = docstring.matchAll(/(\w+)\s*:/g);
            for (const match of paramMatches) {
                documentedParams.add(match[1].toLowerCase());
            }
            for (const paramName of paramNames) {
                if (!documentedParams.has(paramName)) {
                    issues.push({
                        type: 'warning',
                        message: `Parameter '${paramName}' not documented`,
                        suggestion: `Add documentation for parameter '${paramName}'`,
                        confidence: 0.9,
                    });
                }
            }
        }
        // Check return documentation
        if (element?.returns && !docLower.includes('return')) {
            issues.push({
                type: 'warning',
                message: 'Return value not documented',
                suggestion: 'Add return section to docstring',
                confidence: 0.7,
            });
        }
    }
    validateJSDoc(docstring, element, issues, missingSections) {
        // Check for JSDoc format
        if (!docstring.includes('@')) {
            issues.push({
                type: 'warning',
                message: 'Docstring should follow JSDoc format',
                suggestion: 'Use @param, @returns, etc. for JSDoc',
                confidence: 0.7,
            });
        }
        // Check for required tags
        const jsdocTags = ['@param', '@returns', '@throws', '@example'];
        const docLower = docstring.toLowerCase();
        for (const tag of jsdocTags) {
            const tagLower = tag.toLowerCase();
            if (!docLower.includes(tagLower)) {
                missingSections.push(tag.slice(1));
            }
        }
        // Validate @param tags
        if (element?.params) {
            const paramTags = docstring.match(/@param\s+\{.*?\}\s+(\w+)/g) || [];
            const documentedParams = new Set();
            paramTags.forEach(tag => {
                const match = tag.match(/@param\s+\{.*?\}\s+(\w+)/);
                if (match)
                    documentedParams.add(match[1].toLowerCase());
            });
            element.params.forEach((param) => {
                if (!documentedParams.has(param.name.toLowerCase())) {
                    issues.push({
                        type: 'warning',
                        message: `Parameter '${param.name}' not documented with @param`,
                        suggestion: `Add @param tag for parameter '${param.name}'`,
                        confidence: 0.9,
                    });
                }
            });
        }
    }
    validateJavaDoc(docstring, element, issues, missingSections) {
        // Check for JavaDoc format
        if (!docstring.startsWith('/**')) {
            issues.push({
                type: 'warning',
                message: `${element} JavaDoc should start with /**`,
                suggestion: 'Use /** to start JavaDoc comments',
                confidence: 0.8,
            });
        }
        // Check for common tags
        const javadocTags = ['@param', '@return', '@throws', '@exception', '@see', '@since'];
        const docLower = docstring.toLowerCase();
        for (const tag of javadocTags) {
            const tagLower = tag.toLowerCase();
            if (!docLower.includes(tagLower)) {
                missingSections.push(tag.slice(1));
            }
        }
    }
    validateGenericDocstring(docstring, element, issues, missingSections) {
        // Basic validation for any language
        if (docstring.length < 20) {
            issues.push({
                type: 'warning',
                message: `Docstring ${element} is very short`,
                suggestion: `Add more detailed documentation, ${missingSections.length > 0 ? 'including sections: ' + missingSections.join(', ') : ''}`,
                confidence: 0.6,
            });
        }
        // Check for at least a brief description
        const lines = docstring.split('\n');
        const firstLine = lines[0].trim();
        if (firstLine.length < 10) {
            issues.push({
                type: 'warning',
                message: 'Brief description is too short',
                suggestion: 'Add a one-sentence description of what the element does',
                confidence: 0.7,
            });
        }
    }
}
exports.DocstringValidator = DocstringValidator;
class ConflictResolver {
    resolveConflicts(issues) {
        if (!Array.isArray(issues) || issues.length === 0)
            return issues;
        const resolvedIssues = [...issues];
        const conflicts = this.findConflicts(resolvedIssues);
        for (const conflict of conflicts) {
            this.resolveConflict(conflict, resolvedIssues);
        }
        return resolvedIssues.filter(issue => !issue.resolved);
    }
    findConflicts(issues) {
        const conflicts = [];
        const locationMap = new Map();
        // Group issues by location
        issues.forEach(issue => {
            const location = `${issue.filePath || ''}:${issue.line || 0}:${issue.column || 0}`;
            if (!locationMap.has(location)) {
                locationMap.set(location, []);
            }
            locationMap.get(location).push(issue);
        });
        // Find locations with multiple issues
        locationMap.forEach((locationIssues, location) => {
            if (locationIssues.length > 1) {
                conflicts.push({
                    issues: locationIssues,
                    location,
                });
            }
        });
        return conflicts;
    }
    resolveConflict(conflict, allIssues) {
        const conflictingIssues = conflict.issues;
        // Strategy 1: Keep the most severe issue
        const severityOrder = ['critical', 'error', 'warning', 'suggestion', 'info'];
        let mostSevere = conflictingIssues[0];
        for (const issue of conflictingIssues) {
            const currentSeverity = severityOrder.indexOf(issue.type);
            const mostSevereIndex = severityOrder.indexOf(mostSevere.type);
            if (currentSeverity < mostSevereIndex) {
                mostSevere = issue;
            }
            else if (currentSeverity === mostSevereIndex) {
                // Tie break by confidence
                if ((issue.confidence || 0) > (mostSevere.confidence || 0)) {
                    mostSevere = issue;
                }
            }
        }
        // Mark other issues as resolved
        conflictingIssues.forEach(issue => {
            if (issue !== mostSevere) {
                issue.resolved = true;
                issue.resolution = `Resolved in favor of more severe issue: ${mostSevere.id}`;
            }
        });
        // Strategy 2: Merge similar issues
        this.mergeSimilarIssues(conflictingIssues, allIssues);
    }
    mergeSimilarIssues(issues, allIssues) {
        const messageGroups = new Map();
        // Group by message similarity
        issues.forEach(issue => {
            const key = this.normalizeMessage(issue.message);
            if (!messageGroups.has(key)) {
                messageGroups.set(key, []);
            }
            messageGroups.get(key).push(issue);
        });
        // Merge groups with similar messages
        messageGroups.forEach((similarIssues, key) => {
            if (similarIssues.length > 1) {
                const mergedIssue = this.mergeIssues(similarIssues);
                // Remove original issues
                similarIssues.forEach(issue => {
                    issue.resolved = true;
                    issue.resolution = `Merged ${key} with similar issues`;
                });
                // Add merged issue
                allIssues.push(mergedIssue);
            }
        });
    }
    normalizeMessage(message) {
        return message
            .toLowerCase()
            .replace(/[^\w\s]/g, '')
            .replace(/\s+/g, ' ')
            .trim();
    }
    mergeIssues(issues) {
        // Merge multiple issues into one
        const merged = {
            id: `merged-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            type: 'warning', // Default
            message: '',
            confidence: 0,
            tags: new Set(),
            sources: [],
        };
        let highestSeverity = 'info';
        const severityOrder = ['critical', 'error', 'warning', 'suggestion', 'info'];
        issues.forEach(issue => {
            merged.sources.push({
                id: issue.id,
                type: issue.type,
                agent: issue.sourceAgent || 'unknown',
            });
            // Track highest severity
            const currentIndex = severityOrder.indexOf(issue.type);
            const highestIndex = severityOrder.indexOf(highestSeverity);
            if (currentIndex < highestIndex) {
                highestSeverity = issue.type;
            }
            // Accumulate confidence
            merged.confidence += issue.confidence || 0;
            // Collect tags
            if (issue.tags && Array.isArray(issue.tags)) {
                issue.tags.forEach((tag) => merged.tags.add(tag));
            }
        });
        merged.type = highestSeverity;
        merged.confidence = merged.confidence / issues.length;
        merged.tags = Array.from(merged.tags);
        // Create combined message
        if (issues.length === 1) {
            merged.message = issues[0].message;
        }
        else {
            const uniqueMessages = new Set(issues.map((i) => i.message));
            merged.message = `${issues.length} issues at this location: ${Array.from(uniqueMessages).join('; ')}`;
        }
        return merged;
    }
}
exports.ConflictResolver = ConflictResolver;
class PriorityCalculator {
    calculatePriorities(issues, context) {
        if (!Array.isArray(issues) || issues.length === 0)
            return [];
        return issues
            .map(issue => {
            const priority = this.calculatePriority(issue, context);
            return {
                ...issue,
                priority,
                priorityScore: priority.score,
                priorityFactors: priority.factors,
            };
        })
            .sort((a, b) => b.priorityScore - a.priorityScore);
    }
    calculatePriority(issue, context) {
        let score = 50; // Base score
        const factors = [];
        // Severity factor
        const severityScore = this.getSeverityScore(issue.type);
        score += severityScore.points;
        factors.push(severityScore.factor);
        // Confidence factor
        const confidenceScore = this.getConfidenceScore(issue.confidence);
        score += confidenceScore.points;
        factors.push(confidenceScore.factor);
        // Impact factor
        const impactScore = this.getImpactScore(issue, context);
        score += impactScore.points;
        factors.push(...impactScore.factors);
        // Business factor
        const businessScore = this.getBusinessScore(issue, context);
        score += businessScore.points;
        factors.push(...businessScore.factors);
        // Recent activity factor
        const recentScore = this.getRecentActivityScore(context);
        score += recentScore.points;
        factors.push(recentScore.factor);
        // Normalize score to 0-100
        score = Math.max(0, Math.min(100, score));
        return { score, factors };
    }
    getSeverityScore(type) {
        const severityMap = {
            critical: { points: 30, factor: 'critical-severity' },
            error: { points: 20, factor: 'error-severity' },
            warning: { points: 10, factor: 'warning-severity' },
            suggestion: { points: 5, factor: 'suggestion-severity' },
            info: { points: 0, factor: 'info-severity' },
        };
        return severityMap[type] || { points: 5, factor: 'unknown-severity' };
    }
    getConfidenceScore(confidence) {
        if (confidence >= 0.8)
            return { points: 10, factor: 'high-confidence' };
        if (confidence >= 0.6)
            return { points: 5, factor: 'medium-confidence' };
        if (confidence >= 0.4)
            return { points: 0, factor: 'low-confidence' };
        return { points: -5, factor: 'very-low-confidence' };
    }
    getImpactScore(issue, context) {
        let points = 0;
        const factors = [];
        // Security impact
        if (issue.tags?.includes('security')) {
            points += 15;
            factors.push('security-impact');
        }
        // Performance impact
        if (issue.tags?.includes('performance')) {
            points += 10;
            factors.push('performance-impact');
        }
        // Architecture impact
        if (issue.tags?.includes('architecture') || issue.tags?.includes('design')) {
            points += 8;
            factors.push('architecture-impact');
        }
        // Test coverage impact
        if (context?.testCoverage && issue.line && context.testCoverage[issue.line] === false) {
            points += 5;
            factors.push('untested-code');
        }
        return { points, factors };
    }
    getBusinessScore(issue, context) {
        let points = 0;
        const factors = [];
        // Customer-facing impact
        if (context?.isCustomerFacing &&
            issue.line &&
            context.customerFacingLines?.includes(issue.line)) {
            points += 12;
            factors.push('customer-facing');
        }
        // Revenue impact
        if (context?.isRevenueCritical) {
            points += 10;
            factors.push('revenue-critical');
        }
        // Compliance impact
        if (issue.tags?.includes('compliance') || issue.tags?.includes('legal')) {
            points += 15;
            factors.push('compliance-impact');
        }
        return { points, factors };
    }
    getRecentActivityScore(context) {
        if (!context?.lastModified)
            return { points: 0, factor: 'no-recent-activity' };
        const daysSinceModified = (Date.now() - new Date(context.lastModified).getTime()) / (1000 * 60 * 60 * 24);
        if (daysSinceModified < 7) {
            return { points: 10, factor: 'recently-modified' };
        }
        else if (daysSinceModified < 30) {
            return { points: 5, factor: 'recently-touched' };
        }
        return { points: 0, factor: 'no-recent-activity' };
    }
}
exports.PriorityCalculator = PriorityCalculator;
//# sourceMappingURL=helperClasses.js.map