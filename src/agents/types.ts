// src/agents/types.ts
// Add this interface at the top of the file or in a types file
export interface DocumentationIssue {
  id: string;
  type: 'critical' | 'error' | 'warning' | 'info' | 'suggestion';
  message: string;
  line?: number;
  codeSnippet?: string;
  suggestion?: string;
  confidence: number;
  tags: string[];
}
export interface TestPattern {
  test: RegExp; // Required for patterns using test()
  name?: string;
  severity: string;
  description?: string;
  suggestion: string;
  confidence: number;
  message?: string;
}

export interface RegexPattern {
  regex: RegExp; // Required for patterns using regex
  severity: string;
  message: string;
  suggestion: string;
  confidence: number;
  // tags: string[];
  name?: string;
}

// Add these interfaces at the top of the file or in a shared types file
export interface CohesionMetric {
  name: string;
  type: string;
  cohesion: number;
  line: number;
}

export interface CouplingMetric {
  from: string;
  to: string;
  coupling: number;
}

export interface FeatureEnvyIssue {
  method: string;
  foreignAccess: number;
  ownAccess: number;
  line: number;
  confidence: number;
}
export interface DependencyAnalyzer {
  analyze(ast: any, filePath: string): any;
}

// src/agents/types.ts
export interface ArchitecturalPattern {
  name: string;
  category: string;
  description?: string;
}

export interface PerformancePattern {
  name: string;
  description?: string;
  category?: string;
}

export interface SecurityRule {
  name: string;
  description?: string;
  severity?: string;
}

export interface DocumentationRule {
  name: string;
  description?: string;
  category?: string;
  language?: string;
}

export interface Vulnerability {
  id: string;
  title: string;
  severity: string;
  description?: string;
  recommendation?: string;
  fixedVersion?: string;
  category: string;
  cweId: string;
  references?: string[];
}

export interface CohesionCouplingAnalyzer {
  analyzeCohesion(ast: any): any[];
  analyzeCoupling(ast: any): any[];
}

export interface DataFlowAnalyzer {
  analyzeTaint(ast: any, inputSources: any[], sensitiveSinks: any[]): any[];
}

export interface ComplexityAnalyzer {
  analyzeTimeComplexity(func: any): any;
}

export interface ResourceTracker {
  // Add methods as needed
}

export interface CommentAnalyzer {
  // Add methods as needed
}

export interface DocstringValidator {
  validate(docstring: string, element: any, language: string): any;
}

export interface ConflictResolver {
  resolveConflicts(issues: any[]): any[];
}

export interface PriorityCalculator {
  calculatePriorities(issues: any[], context: any): any[];
}
