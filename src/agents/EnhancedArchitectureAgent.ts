// src/agents/EnhancedArchitectureAgent.ts
import { EnhancedBaseAgent, EnhancedAnalysisResult } from './EnhancedBaseAgent';
import { DependencyAnalyzer, CohesionCouplingAnalyzer } from './helperClasses';
import { CohesionMetric, CouplingMetric, FeatureEnvyIssue } from './types';

export class EnhancedArchitectureAgent extends EnhancedBaseAgent {
  private dependencyAnalyzer: DependencyAnalyzer;
  private cohesionCouplingAnalyzer: CohesionCouplingAnalyzer;

  constructor() {
    super('Architecture', 'Architectural analysis and design pattern validation', [
      'design-pattern-analysis',
      'dependency-analysis',
      'cohesion-coupling',
      'layering-validation',
      'architectural-smells',
    ]);

    this.dependencyAnalyzer = new DependencyAnalyzer();
    this.cohesionCouplingAnalyzer = new CohesionCouplingAnalyzer();
  }

  private async parseToAST(filePath: string, content: string): Promise<any> {
    const language = this.detectLanguage(filePath); // Now uses the base class method

    try {
      switch (language) {
        case 'javascript':
        case 'typescript':
          const babelParser = require('@babel/parser');  //await import('@babel/parser');
          return babelParser.parse(content, {
            sourceType: 'module',
            plugins: ['typescript', 'jsx'],
          });

        case 'python':
          return {
            type: 'python',
            content: content,
            lines: content.split('\n'),
          };

        case 'java':
          return {
            type: 'java',
            content: content,
            lines: content.split('\n'),
          };

        default:
          return {
            type: 'generic',
            content: content,
            lines: content.split('\n'),
          };
      }
    } catch (error) {
      console.warn(`Failed to parse ${filePath} to AST:`, error);
      return {
        type: 'error',
        content: content,
        lines: content.split('\n'),
        error: String(error),
      };
    }
  }

  private async buildProjectContext(files: Array<{ path: string; content: string }>): Promise<any> {
    const context: any = {
      files: files.map(file => ({
        path: file.path,
        language: this.detectLanguage(file.path), // Now uses the base class method
        lines: file.content.split('\n').length,
        size: file.content.length,
      })),
      dependencies: {},
      configFiles: [],
      entryPoints: [],
      languageStats: {},
      totalLines: 0,
      complexityScore: 0,
      scale: 'small',
      teamSize: 'small',
      domain: 'general',
    };

    context.files.forEach((file: any) => {
      const language = file.language || 'unknown';
      context.languageStats[language] = (context.languageStats[language] || 0) + 1;
      context.totalLines += file.lines;

      if (this.isEntryPoint(file.path)) {
        context.entryPoints.push(file.path);
      }

      const deps = this.extractBasicDependencies(file.path, files);
      Object.assign(context.dependencies, deps);
    });

    context.complexityScore = this.calculateProjectComplexity(context);
    return context;
  }

  private isEntryPoint(filePath: string): boolean {
    const fileName = filePath.toLowerCase();
    const entryPointNames = [
      'main.js',
      'index.js',
      'app.js',
      'server.js',
      'main.ts',
      'index.ts',
      'app.ts',
      'server.ts',
      'main.py',
      'app.py',
      'server.py',
      'main.java',
      'app.java',
      'Application.java',
    ];
    return entryPointNames.some(name => fileName.endsWith(name));
  }

  private extractBasicDependencies(
    filePath: string,
    files: Array<{ path: string; content: string }>
  ): Record<string, string> {
    const deps: Record<string, string> = {};
    const file = files.find(f => f.path === filePath);

    if (!file) return deps;

    const content = file.content;

    if (filePath.endsWith('package.json')) {
      try {
        const pkg = JSON.parse(content);
        Object.assign(deps, pkg.dependencies || {}, pkg.devDependencies || {});
      } catch (error) {
        // JSON parse error
      }
    }

    const importPatterns = [
      /import\s+.*from\s+['"]([^'"]+)['"]/g,
      /require\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
      /from\s+['"]([^'"]+)['"]\s+import/g,
    ];

    importPatterns.forEach(pattern => {
      let match;
      while ((match = pattern.exec(content)) !== null) {
        const dep = match[1];
        if (!dep.startsWith('.') && !dep.startsWith('/')) {
          deps[dep] = 'unknown';
        }
      }
    });

    return deps;
  }

  private detectDesignPatterns(ast: any, language: string): any[] {
    const patterns: any[] = [];

    try {
      if (language === 'javascript' || language === 'typescript') {
        if (ast.type === 'Program') {
          this.traverseAST(ast, node => {
            if (node.type === 'FunctionDeclaration' || node.type === 'FunctionExpression') {
              if (this.containsNewKeyword(node) && this.returnsValue(node)) {
                patterns.push({
                  name: 'Factory Pattern',
                  category: 'Creational',
                  line: this.getNodeLine(node),
                  example: 'Function creates and returns new objects',
                });
              }
            }
          });
        }
      }
    } catch (error) {
      console.warn('Design pattern detection failed:', error);
    }

    return patterns;
  }

  private traverseAST(node: any, callback: (node: any) => void): void {
    callback(node);

    for (const key in node) {
      if (node[key] && typeof node[key] === 'object') {
        if (Array.isArray(node[key])) {
          node[key].forEach((child: any) => {
            if (child && typeof child === 'object') {
              this.traverseAST(child, callback);
            }
          });
        } else {
          this.traverseAST(node[key], callback);
        }
      }
    }
  }

  private containsNewKeyword(node: any): boolean {
    let found = false;
    this.traverseAST(node, child => {
      if (child.type === 'NewExpression') {
        found = true;
      }
    });
    return found;
  }

  private returnsValue(node: any): boolean {
    let returns = false;
    this.traverseAST(node, child => {
      if (child.type === 'ReturnStatement') {
        returns = true;
      }
    });
    return returns;
  }

  private getNodeLine(node: any): number {
    return node.loc?.start?.line || 1;
  }

  private calculateProjectComplexity(context: any): number {
    const fileCount = context.files.length;
    const languageCount = Object.keys(context.languageStats).length;
    const totalLines = context.totalLines;

    let complexity = 1;
    complexity += Math.log(fileCount + 1) * 0.5;
    complexity += (languageCount - 1) * 0.3;
    complexity += Math.log(totalLines / 1000 + 1) * 0.8;

    return Math.min(complexity, 10);
  }

  // REMOVED the duplicate detectLanguage method - using the base class method instead

  async analyze(filePath: string, content: string, context?: any): Promise<EnhancedAnalysisResult> {
    const startTime = Date.now();

    const projectContext =
      context?.projectContext ||
      (await this.buildProjectContext([
        {
          path: filePath,
          content,
        },
      ]));

    const analyses = [
      () => this.analyzeDesignPatterns(filePath, content, projectContext),
      () => this.analyzeDependencies(filePath, content),
      () => this.analyzeCohesionCoupling(filePath, content),
      () => this.analyzeLayering(filePath, content),
      () => this.detectArchitecturalSmells(filePath, content),
    ];

    const allIssues = [];
    for (const analysis of analyses) {
      try {
        const issues = await analysis();
        allIssues.push(...issues);
      } catch (error) {
        console.warn(`Architectural analysis stage failed:`, error);
      }
    }

    let aiResult = { issues: [], summary: '', metrics: {} };
    if (this.needsAIArchitecturalAnalysis(content, projectContext)) {
      aiResult = await this.aiArchitecturalAnalysis(filePath);
    }

    const mergedIssues = this.mergeIssues([...allIssues, ...aiResult.issues]);
    const prioritizedIssues = this.prioritizeArchitecturalIssues(mergedIssues);

    const metrics = this.calculateArchitecturalMetrics(prioritizedIssues);

    return {
      agent: this.name,
      issues: prioritizedIssues,
      summary: aiResult.summary || this.generateArchitecturalSummary(metrics),
      metrics: {
        ...metrics,
        ...aiResult.metrics,
      },
      insights: this.generateArchitecturalInsights(prioritizedIssues, projectContext),
      timeSpent: Date.now() - startTime,
    };
  }

  private async analyzeDesignPatterns(
    filePath: string,
    content: string,
    projectContext: any
  ): Promise<any[]> {
    const issues: any[] = [];
    const language = this.detectLanguage(filePath); // Now uses the base class method

    try {
      const ast = await this.parseToAST(filePath, content);
      const detectedPatterns = this.detectDesignPatterns(ast, language);

      detectedPatterns.forEach(pattern => {
        const appropriateness = this.evaluatePatternAppropriateness(pattern, projectContext);

        if (!appropriateness.isAppropriate) {
          issues.push({
            id: `pattern-inappropriate-${pattern.name}`,
            type: 'warning',
            message: `${pattern.name} pattern may not be appropriate here`,
            line: pattern.line,
            codeSnippet: pattern.example,
            suggestion: appropriateness.suggestion,
            confidence: appropriateness.confidence,
            tags: ['design-pattern', 'architecture', pattern.category],
          });
        }

        const qualityIssues = this.evaluatePatternQuality(pattern, ast);
        issues.push(
          ...qualityIssues.map(issue => ({
            ...issue,
            id: `pattern-quality-${pattern.name}-${issue.type}`,
            tags: [...(issue.tags || []), 'design-pattern', 'quality'],
          }))
        );
      });

      const antiPatterns = this.detectAntiPatterns(ast);
      antiPatterns.forEach(antiPattern => {
        issues.push({
          id: `anti-pattern-${antiPattern.name}`,
          type: antiPattern.severity,
          message: `Architectural anti-pattern detected: ${antiPattern.name}`,
          line: antiPattern.line,
          codeSnippet: antiPattern.example,
          suggestion: antiPattern.suggestion,
          confidence: antiPattern.confidence,
          tags: ['anti-pattern', 'architecture', 'refactoring'],
        });
      });

      const suggestedPatterns = this.suggestMissingPatterns(ast);
      suggestedPatterns.forEach(suggestion => {
        issues.push({
          id: `pattern-suggestion-${suggestion.name}`,
          type: 'suggestion',
          message: `Consider using ${suggestion.name} pattern for: ${suggestion.reason}`,
          line: suggestion.line,
          suggestion: suggestion.implementation,
          confidence: suggestion.confidence,
          tags: ['design-pattern', 'suggestion', 'architecture'],
        });
      });
    } catch (error) {
      console.warn(`Design pattern analysis failed:`, error);
    }

    return issues;
  }

  private async analyzeDependencies(filePath: string, content: string): Promise<any[]> {
    const issues = [];

    try {
      const ast = await this.parseToAST(filePath, content);
      const dependencies = this.dependencyAnalyzer.analyze(ast, filePath);

      const circularDeps = this.detectCircularDependencies(dependencies);
      circularDeps.forEach(circular => {
        issues.push({
          id: `circular-dependency-${circular.from}-${circular.to}`,
          type: 'error',
          message: `Circular dependency detected between ${circular.from} and ${circular.to}`,
          suggestion:
            'Break the cycle by introducing interfaces, dependency inversion, or restructuring.',
          confidence: 1.0,
          tags: ['dependency', 'circular', 'architecture'],
        });
      });

      const inappropriateDeps = this.detectInappropriateDependencies(dependencies);
      inappropriateDeps.forEach(dep => {
        issues.push({
          id: `inappropriate-dependency-${dep.from}-${dep.to}`,
          type: 'warning',
          message: `Inappropriate dependency: ${dep.from} depends on ${dep.to}`,
          suggestion: dep.suggestion,
          confidence: dep.confidence,
          tags: ['dependency', 'layering', 'architecture'],
        });
      });

      const diViolations = this.checkDependencyInversion(content);
      diViolations.forEach(violation => {
        issues.push({
          id: `di-violation-${violation.component}`,
          type: 'warning',
          message: `Dependency inversion principle violation in ${violation.component}`,
          line: violation.line,
          codeSnippet: violation.code,
          suggestion: 'Depend on abstractions (interfaces) rather than concrete implementations.',
          confidence: 0.85,
          tags: ['solid', 'dependency-inversion', 'architecture'],
        });
      });

      const stabilityAnalysis = this.analyzeDependencyStability(dependencies);
      if (stabilityAnalysis.isUnstable) {
        issues.push({
          id: 'unstable-dependencies',
          type: 'warning',
          message: 'High dependency instability detected',
          suggestion: stabilityAnalysis.suggestion,
          confidence: stabilityAnalysis.confidence,
          tags: ['dependency', 'stability', 'architecture'],
        });
      }
    } catch (error) {
      console.warn(`Dependency analysis failed:`, error);
    }

    return issues;
  }

  private async analyzeCohesionCoupling(filePath: string, content: string): Promise<any[]> {
    const issues: any[] = [];

    try {
      const ast = await this.parseToAST(filePath, content);
      const cohesionMetrics = this.cohesionCouplingAnalyzer.analyzeCohesion(
        ast
      ) as CohesionMetric[];

      cohesionMetrics.forEach(metric => {
        if (metric.cohesion < 0.3) {
          issues.push({
            id: `low-cohesion-${metric.name}`,
            type: 'warning',
            message: `Low cohesion in ${metric.type} "${metric.name}" (${Math.round(metric.cohesion * 100)}%)`,
            line: metric.line,
            suggestion:
              'Consider splitting into smaller, more focused units with single responsibility.',
            confidence: 0.8,
            tags: ['cohesion', 'solid', 'refactoring'],
          });
        } else if (metric.cohesion > 0.9) {
          issues.push({
            id: `high-cohesion-${metric.name}`,
            type: 'warning',
            message: `Very high cohesion in ${metric.type} "${metric.name}" - may be a god object`,
            line: metric.line,
            suggestion: "Ensure this class has a single responsibility and isn't doing too much.",
            confidence: 0.7,
            tags: ['cohesion', 'god-object', 'refactoring'],
          });
        }
      });

      const couplingMetrics = this.cohesionCouplingAnalyzer.analyzeCoupling(
        ast
      ) as CouplingMetric[];
      couplingMetrics.forEach(metric => {
        if (metric.coupling > 0.7) {
          issues.push({
            id: `high-coupling-${metric.from}-${metric.to}`,
            type: 'warning',
            message: `High coupling between ${metric.from} and ${metric.to}`,
            suggestion: 'Reduce coupling through interfaces, events, or mediator pattern.',
            confidence: 0.75,
            tags: ['coupling', 'decoupling', 'architecture'],
          });
        }
      });

      const featureEnvy = this.detectFeatureEnvy(ast) as FeatureEnvyIssue[];
      featureEnvy.forEach(envy => {
        issues.push({
          id: `feature-envy-${envy.method}`,
          type: 'suggestion',
          message: `Feature envy: method "${envy.method}" uses ${envy.foreignAccess} foreign accesses vs ${envy.ownAccess} own`,
          line: envy.line,
          suggestion: "Consider moving this method to the class it's most interested in.",
          confidence: envy.confidence,
          tags: ['code-smell', 'refactoring', 'cohesion'],
        });
      });
    } catch (error) {
      console.warn(`Cohesion/coupling analysis failed:`, error);
    }

    return issues;
  }

  private detectFeatureEnvy(ast: any): Array<{
    method: string;
    foreignAccess: number;
    ownAccess: number;
    line: number;
    confidence: number;
  }> {
    const featureEnvyIssues: Array<{
      method: string;
      foreignAccess: number;
      ownAccess: number;
      line: number;
      confidence: number;
    }> = [];

    try {
      this.traverseAST(ast, node => {
        if (
          node.type === 'FunctionDeclaration' ||
          node.type === 'FunctionExpression' ||
          node.type === 'MethodDefinition'
        ) {
          const methodName = node.id?.name || 'anonymous';
          let foreignAccess = 0;
          let ownAccess = 0;

          this.traverseAST(node, child => {
            if (child.type === 'MemberExpression') {
              const objectName = this.getObjectName(child.object);
              if (objectName === 'this' || objectName === 'self') {
                ownAccess++;
              } else if (objectName && objectName !== methodName) {
                foreignAccess++;
              }
            }
          });

          if (foreignAccess > ownAccess * 2 && foreignAccess > 2) {
            featureEnvyIssues.push({
              method: methodName,
              foreignAccess,
              ownAccess,
              line: this.getNodeLine(node),
              confidence: Math.min(0.3 + (foreignAccess - ownAccess) / 10, 0.9),
            });
          }
        }
      });
    } catch (error) {
      console.warn('Feature envy detection failed:', error);
    }

    return featureEnvyIssues;
  }

  private getObjectName(objectNode: any): string {
    if (objectNode.type === 'ThisExpression') {
      return 'this';
    } else if (objectNode.type === 'Identifier') {
      return objectNode.name;
    } else if (objectNode.type === 'MemberExpression') {
      return this.getObjectName(objectNode.object) + '.' + (objectNode.property.name || '');
    }
    return '';
  }

  private async aiArchitecturalAnalysis(filePath: string): Promise<any> {
    // Get language for analysis context
    const language = this.detectLanguage(filePath);

    return {
      issues: [],
      summary: `AI architectural analysis for ${language} code requires Gemini API integration`,
      metrics: {
        architecturalScore: 75,
        maintainability: 70,
        scalability: 80,
        testability: 65,
        language: language,
      },
    };
  }

  private needsAIArchitecturalAnalysis(content: string, projectContext: any): boolean {
    const isComplexFile = content.length > 1000;
    const hasMultipleLanguages = Object.keys(projectContext.languageStats || {}).length > 2;
    const isLargeProject = projectContext.totalLines > 1000;

    return isComplexFile || hasMultipleLanguages || isLargeProject;
  }

  private evaluatePatternAppropriateness(pattern: any, projectContext: any): any {
    const isLargeProject = projectContext.totalLines > 5000;
    const isMicroservices = projectContext.scale === 'large' && projectContext.teamSize === 'large';

    let isAppropriate = true;
    let suggestion = '';
    let confidence = 0.7;

    if (pattern.name.includes('Microservices') && !isMicroservices) {
      isAppropriate = false;
      suggestion =
        'Microservices pattern may be overkill for this project size. Consider monolithic or layered architecture.';
      confidence = 0.8;
    }

    if (pattern.category === 'Architectural' && !isLargeProject) {
      isAppropriate = false;
      suggestion = 'Consider simpler patterns for smaller projects.';
      confidence = 0.6;
    }

    return { isAppropriate, suggestion, confidence };
  }

  private evaluatePatternQuality(pattern: any, ast: any): any[] {
    const issues = [];

    if (pattern.name === 'Factory Pattern') {
      const hasErrorHandling = this.checkErrorHandling(ast);
      if (!hasErrorHandling) {
        issues.push({
          type: 'suggestion',
          message: 'Factory pattern should include proper error handling for object creation',
          suggestion: 'Add try-catch blocks and validation in factory methods',
          confidence: 0.7,
        });
      }
    }

    return issues;
  }

  private checkErrorHandling(ast: any): boolean {
    let hasErrorHandling = false;

    this.traverseAST(ast, node => {
      if (node.type === 'TryStatement' || node.type === 'CatchClause') {
        hasErrorHandling = true;
      }
    });

    return hasErrorHandling;
  }

  private detectAntiPatterns(ast: any): any[] {
    const antiPatterns: any[] = [];

    this.traverseAST(ast, node => {
      if (node.type === 'ClassDeclaration' || node.type === 'ClassBody') {
        const methodCount = this.countMethods(node);
        const propertyCount = this.countProperties(node);

        if (methodCount > 15 || propertyCount > 20) {
          antiPatterns.push({
            name: 'God Object',
            severity: 'warning',
            line: this.getNodeLine(node),
            example: 'Class with many methods and properties',
            suggestion: 'Split into smaller, more focused classes with single responsibility',
            confidence: 0.8,
          });
        }
      }
    });

    return antiPatterns;
  }

  private countMethods(node: any): number {
    let count = 0;
    this.traverseAST(node, child => {
      if (child.type === 'MethodDefinition' || child.type === 'ClassMethod') {
        count++;
      }
    });
    return count;
  }

  private countProperties(node: any): number {
    let count = 0;
    this.traverseAST(node, child => {
      if (child.type === 'Property' || child.type === 'ClassProperty') {
        count++;
      }
    });
    return count;
  }

  private suggestMissingPatterns(ast: any): any[] {
    const suggestions: any[] = [];

    this.traverseAST(ast, node => {
      if (node.type === 'NewExpression') {
        const className = this.getClassName(node);
        if (className) {
          suggestions.push({
            name: 'Factory Pattern',
            reason: `Multiple direct instantiations of ${className} found`,
            line: this.getNodeLine(node),
            implementation: `Create a factory class/method to encapsulate ${className} creation`,
            confidence: 0.6,
          });
        }
      }
    });

    return suggestions;
  }

  private getClassName(newExpr: any): string {
    if (newExpr.callee && newExpr.callee.name) {
      return newExpr.callee.name;
    }
    return '';
  }

  private detectCircularDependencies(dependencies: any): any[] {
    const circularDeps: any[] = [];

    const visited = new Set<string>();
    const stack = new Set<string>();

    const detect = (node: string, path: string[]) => {
      if (stack.has(node)) {
        const cycleStart = path.indexOf(node);
        const cycle = path.slice(cycleStart);
        circularDeps.push({
          from: cycle[cycle.length - 1],
          to: node,
          cycle: cycle,
        });
        return;
      }

      if (visited.has(node)) return;

      visited.add(node);
      stack.add(node);
      path.push(node);

      const neighbors = dependencies[node] || [];
      for (const neighbor of neighbors) {
        detect(neighbor, [...path]);
      }

      stack.delete(node);
      path.pop();
    };

    for (const node in dependencies) {
      detect(node, []);
    }

    return circularDeps;
  }

  private detectInappropriateDependencies(dependencies: any): any[] {
    const inappropriateDeps: any[] = [];

    for (const [from, toList] of Object.entries(dependencies as Record<string, string[]>)) {
      for (const to of toList as string[]) {
        const fromLayer = this.determineComponentLayer(from);
        const toLayer = this.determineComponentLayer(to);

        if (fromLayer === 'ui' && toLayer === 'data') {
          inappropriateDeps.push({
            from,
            to,
            suggestion: 'Introduce a service layer between UI and Data layers',
            confidence: 0.8,
          });
        }
      }
    }

    return inappropriateDeps;
  }

  private determineComponentLayer(componentName: string): string {
    if (
      componentName.includes('ui') ||
      componentName.includes('view') ||
      componentName.includes('controller')
    ) {
      return 'ui';
    } else if (componentName.includes('service') || componentName.includes('business')) {
      return 'service';
    } else if (componentName.includes('domain') || componentName.includes('model')) {
      return 'domain';
    } else if (
      componentName.includes('data') ||
      componentName.includes('repository') ||
      componentName.includes('dao')
    ) {
      return 'data';
    } else if (
      componentName.includes('infra') ||
      componentName.includes('config') ||
      componentName.includes('util')
    ) {
      return 'infrastructure';
    }
    return 'unknown';
  }

  private checkDependencyInversion(content: string): any[] {
    const violations: any[] = [];

    const lines = content.split('\n');

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      if (line.includes('new ') && !line.includes('interface') && !line.includes('abstract')) {
        const context = this.getSurroundingContext(lines, i);

        if (context.includes('constructor') || context.includes('method')) {
          violations.push({
            component: this.extractComponentName(line),
            line: i + 1,
            code: line.trim(),
            suggestion: 'Inject dependency instead of creating it directly',
          });
        }
      }
    }

    return violations;
  }

  private getSurroundingContext(lines: string[], index: number, range: number = 5): string {
    const start = Math.max(0, index - range);
    const end = Math.min(lines.length, index + range + 1);
    return lines.slice(start, end).join('\n');
  }

  private extractComponentName(line: string): string {
    const match = line.match(/new\s+(\w+)/);
    return match ? match[1] : 'unknown';
  }

  private analyzeDependencyStability(dependencies: any): any {
    const instabilityMap: Record<string, number> = {};

    const afferent: Record<string, number> = {};
    const efferent: Record<string, number> = {};

    for (const node in dependencies) {
      afferent[node] = 0;
      efferent[node] = (dependencies[node] || []).length;
    }

    for (const toList of Object.values(dependencies)) {
      for (const to of toList as string[]) {
        afferent[to] = (afferent[to] || 0) + 1;
      }
    }

    let maxInstability = 0;
    for (const node in dependencies) {
      const ca = afferent[node] || 0;
      const ce = efferent[node] || 0;
      instabilityMap[node] = ce / (ca + ce);
      maxInstability = Math.max(maxInstability, instabilityMap[node]);
    }

    const isUnstable = maxInstability > 0.7;
    const suggestion = isUnstable
      ? 'Consider stabilizing high-level modules by reducing their dependencies'
      : 'Dependency structure is relatively stable';

    return {
      isUnstable,
      suggestion,
      confidence: maxInstability,
      instabilityMap,
    };
  }

  private calculateArchitecturalMetrics(issues: any[]): any {
    const metrics: any = {
      cohesionScore: 0.8,
      couplingScore: 0.2,
      modularity: 0.7,
      dependencyStability: 0.9,
      patternAdherence: 0.6,
      layerCompliance: 0.8,
    };

    const circularDeps = issues.filter(i => i.tags?.includes('circular')).length;
    const diViolations = issues.filter(i => i.tags?.includes('dependency-inversion')).length;
    const inappropriateDeps = issues.filter(i =>
      i.tags?.includes('inappropriate-dependency')
    ).length;

    if (circularDeps > 0) {
      metrics.couplingScore += circularDeps * 0.1;
      metrics.dependencyStability -= circularDeps * 0.15;
    }

    if (diViolations > 0) {
      metrics.patternAdherence -= diViolations * 0.1;
    }

    if (inappropriateDeps > 0) {
      metrics.layerCompliance -= inappropriateDeps * 0.1;
    }

    for (const key in metrics) {
      metrics[key] = Math.max(0, Math.min(1, metrics[key]));
    }

    metrics.architecturalHealth =
      metrics.cohesionScore * 0.25 +
      (1 - metrics.couplingScore) * 0.25 +
      metrics.modularity * 0.2 +
      metrics.dependencyStability * 0.15 +
      metrics.patternAdherence * 0.15;

    return metrics;
  }

  private generateArchitecturalSummary(metrics: any): string {
    const health = metrics.architecturalHealth || 0;
    const healthPercent = Math.round(health * 100);

    let summary = `Architectural health: ${healthPercent}%`;

    if (health > 0.8) {
      summary += ' - Excellent architectural quality';
    } else if (health > 0.6) {
      summary += ' - Good architectural quality with some areas for improvement';
    } else if (health > 0.4) {
      summary += ' - Moderate architectural quality, consider refactoring';
    } else {
      summary += ' - Poor architectural quality, significant refactoring needed';
    }

    return summary;
  }

  private generateArchitecturalInsights(issues: any[], projectContext: any): string[] {
    const insights: string[] = [];

    const circularDeps = issues.filter(i => i.tags?.includes('circular')).length;
    if (circularDeps > 0) {
      insights.push(
        `Found ${circularDeps} circular dependency chain${circularDeps > 1 ? 's' : ''} - break these cycles to improve maintainability`
      );
    }

    const diViolations = issues.filter(i => i.tags?.includes('dependency-inversion')).length;
    if (diViolations > 0) {
      insights.push(
        `Found ${diViolations} dependency inversion violation${diViolations > 1 ? 's' : ''} - depend on abstractions, not concretions`
      );
    }

    const inappropriateDeps = issues.filter(i =>
      i.tags?.includes('inappropriate-dependency')
    ).length;
    if (inappropriateDeps > 0) {
      insights.push(
        `Found ${inappropriateDeps} inappropriate dependency${inappropriateDeps > 1 ? 's' : ''} - review architectural layer boundaries`
      );
    }

    const antiPatterns = issues.filter(i => i.tags?.includes('anti-pattern')).length;
    if (antiPatterns > 0) {
      insights.push(
        `Found ${antiPatterns} architectural anti-pattern${antiPatterns > 1 ? 's' : ''} - address these to improve code quality`
      );
    }

    if (projectContext.complexityScore > 7) {
      insights.push(
        'High project complexity detected - consider simplifying architecture or breaking into smaller modules'
      );
    }

    if (Object.keys(projectContext.languageStats || {}).length > 3) {
      insights.push(
        'Multiple programming languages detected - ensure consistent architectural patterns across languages'
      );
    }

    return insights.slice(0, 5);
  }

  private determineFileRole(filePath: string): string {
    const fileName = filePath.toLowerCase();

    if (fileName.includes('controller') || fileName.includes('ctl')) {
      return 'Controller';
    } else if (
      fileName.includes('service') ||
      fileName.includes('provider') ||
      fileName.includes('handler')
    ) {
      return 'Service';
    } else if (
      fileName.includes('model') ||
      fileName.includes('entity') ||
      fileName.includes('dto')
    ) {
      return 'Model/Entity';
    } else if (
      fileName.includes('view') ||
      fileName.includes('component') ||
      fileName.includes('page')
    ) {
      return 'View/Component';
    } else if (
      fileName.includes('repository') ||
      fileName.includes('dao') ||
      fileName.includes('data')
    ) {
      return 'Data Access';
    } else if (
      fileName.includes('config') ||
      fileName.includes('setting') ||
      fileName.includes('property')
    ) {
      return 'Configuration';
    } else if (
      fileName.includes('util') ||
      fileName.includes('helper') ||
      fileName.includes('common')
    ) {
      return 'Utility';
    } else if (fileName.includes('test') || fileName.includes('spec')) {
      return 'Test';
    }

    return 'Other/Unknown';
  }

  private prioritizeArchitecturalIssues(issues: any[]): any[] {
    const priorityMap: Record<string, number> = {
      critical: 0,
      error: 1,
      warning: 2,
      suggestion: 3,
      info: 4,
    };

    return issues.sort((a, b) => {
      const aPriority = priorityMap[a.type] || 5;
      const bPriority = priorityMap[b.type] || 5;

      if (aPriority === bPriority) {
        return (b.confidence || 0) - (a.confidence || 0);
      }

      return aPriority - bPriority;
    });
  }

  private async analyzeLayering(filePath: string, content: string): Promise<any[]> {
    const issues: any[] = [];

    try {
      const ast = await this.parseToAST(filePath, content);
      const fileRole = this.determineFileRole(filePath);

      this.traverseAST(ast, node => {
        if (
          node.type === 'ImportDeclaration' ||
          (node.type === 'CallExpression' && node.callee?.name === 'require')
        ) {
          const importSource = this.getImportSource(node);
          if (importSource) {
            const sourceRole = this.determineComponentLayer(importSource);
            const targetRole = this.determineComponentLayer(fileRole);

            if (this.isLayeringViolation(sourceRole, targetRole)) {
              issues.push({
                id: `layering-violation-${importSource}`,
                type: 'warning',
                message: `Layering violation: ${targetRole} layer depends on ${sourceRole} layer`,
                line: this.getNodeLine(node),
                codeSnippet: this.getNodeCode(node),
                suggestion: 'Refactor to maintain proper architectural layering',
                confidence: 0.7,
                tags: ['layering', 'architecture'],
              });
            }
          }
        }
      });
    } catch (error) {
      console.warn('Layering analysis failed:', error);
    }

    return issues;
  }

  private getImportSource(node: any): string {
    if (node.type === 'ImportDeclaration') {
      return node.source?.value || '';
    } else if (node.type === 'CallExpression' && node.callee?.name === 'require') {
      return node.arguments[0]?.value || '';
    }
    return '';
  }

  private getNodeCode(node: any): string {
    if (node.type === 'ImportDeclaration') {
      return `import from '${node.source?.value || ''}'`;
    } else if (node.type === 'CallExpression' && node.callee?.name === 'require') {
      return `require('${node.arguments[0]?.value || ''}')`;
    }
    return JSON.stringify(node, null, 2).substring(0, 100);
  }

  private isLayeringViolation(sourceLayer: string, targetLayer: string): boolean {
    const allowedDependencies: Record<string, string[]> = {
      ui: ['service', 'domain', 'infrastructure'],
      service: ['domain', 'data', 'infrastructure'],
      domain: [],
      data: ['domain', 'infrastructure'],
      infrastructure: [],
    };

    return !allowedDependencies[targetLayer]?.includes(sourceLayer);
  }

  private async detectArchitecturalSmells(filePath: string, content: string): Promise<any[]> {
    const issues: any[] = [];

    try {
      const ast = await this.parseToAST(filePath, content);

      this.traverseAST(ast, node => {
        if (node.type === 'ClassDeclaration') {
          const methods = this.extractMethods(node);
          const responsibilities = this.estimateResponsibilities(methods);

          if (responsibilities > 3) {
            issues.push({
              id: 'divergent-change',
              type: 'warning',
              message: 'Class appears to have multiple reasons to change (divergent change smell)',
              line: this.getNodeLine(node),
              codeSnippet: node.id?.name || 'anonymous class',
              suggestion:
                'Split class into smaller, more focused classes with single responsibility',
              confidence: 0.6,
              tags: ['architectural-smell', 'refactoring'],
            });
          }
        }
      });
    } catch (error) {
      console.warn('Architectural smell detection failed:', error);
    }

    return issues;
  }

  private extractMethods(classNode: any): any[] {
    const methods: any[] = [];
    this.traverseAST(classNode, node => {
      if (node.type === 'MethodDefinition' || node.type === 'ClassMethod') {
        methods.push(node);
      }
    });
    return methods;
  }

  private estimateResponsibilities(methods: any[]): number {
    const prefixes = new Set<string>();

    methods.forEach(method => {
      const methodName = method.key?.name || '';
      const prefix = methodName.split(/(?=[A-Z])/)[0];
      if (prefix) {
        prefixes.add(prefix.toLowerCase());
      }
    });

    return prefixes.size;
  }
}
