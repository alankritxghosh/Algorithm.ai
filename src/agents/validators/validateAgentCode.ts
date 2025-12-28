/**
 * Agent Code Validator
 * 
 * Validates generated agent code against the AgentRuntime contract using AST analysis.
 * Rejects code that violates the contract or contains forbidden patterns.
 */

import { Project, SyntaxKind, Node, FunctionDeclaration, VariableDeclaration } from "ts-morph";
import type { SourceFile } from "ts-morph";
import { REQUIRED_EXPORT_SIGNATURE } from "../contracts/AgentRuntime";
import { isForbiddenPattern } from "../contracts/allowed-patterns";

export interface ValidationError {
  line: number;
  column: number;
  message: string;
  code: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: string[];
}

/**
 * Validate agent code against the runtime contract
 */
export function validateAgentCode(code: string): ValidationResult {
  const errors: ValidationError[] = [];
  const warnings: string[] = [];

  try {
    // Create a temporary TypeScript project
    const project = new Project({
      useInMemoryFileSystem: true,
      compilerOptions: {
        target: 5, // ES2020
        module: 1, // ES2020
        strict: true,
      },
    });

    // Create a source file from the code
    const sourceFile = project.createSourceFile("agent.ts", code);

    // Check for syntax errors
    const diagnostics = project.getPreEmitDiagnostics();
    if (diagnostics.length > 0) {
      for (const diagnostic of diagnostics) {
        const message = diagnostic.getMessageText().toString();
        const start = diagnostic.getStart();
        const lineAndColumn = start
          ? sourceFile.getLineAndColumnAtPos(start)
          : { line: 1, column: 1 };

        errors.push({
          line: lineAndColumn.line,
          column: lineAndColumn.column,
          message: `TypeScript error: ${message}`,
          code: "TS_ERROR",
        });
      }
    }

    // Check for forbidden patterns
    checkForbiddenPatterns(sourceFile, errors);

    // Check for required export
    const hasRequiredExport = checkRequiredExport(sourceFile, errors);

    if (!hasRequiredExport) {
      errors.push({
        line: 1,
        column: 1,
        message: `Code must export a default async function with signature: ${REQUIRED_EXPORT_SIGNATURE.name}(input: AgentInput, context: AgentContext): Promise<AgentOutput>`,
        code: "MISSING_EXPORT",
      });
    }

    // Check for dangerous imports
    checkDangerousImports(sourceFile, errors, warnings);

    // Check for filesystem access
    checkFilesystemAccess(sourceFile, errors);

    // Check for network access (outside SDK)
    checkNetworkAccess(sourceFile, errors, warnings);

  } catch (error) {
    // If we can't parse the code, it's invalid
    errors.push({
      line: 1,
      column: 1,
      message: `Failed to parse code: ${error instanceof Error ? error.message : String(error)}`,
      code: "PARSE_ERROR",
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Check for forbidden patterns in the code
 */
function checkForbiddenPatterns(
  sourceFile: SourceFile,
  errors: ValidationError[]
): void {
  sourceFile.forEachDescendant((node) => {
    if (isForbiddenPattern(node)) {
      const start = node.getStart();
      const lineAndColumn = sourceFile.getLineAndColumnAtPos(start);

      errors.push({
        line: lineAndColumn.line,
        column: lineAndColumn.column,
        message: `Forbidden pattern detected: ${node.getText().substring(0, 50)}`,
        code: "FORBIDDEN_PATTERN",
      });
    }
  });
}

/**
 * Check if code has the required default export
 */
function checkRequiredExport(
  sourceFile: SourceFile,
  errors: ValidationError[]
): boolean {
  // Check for default export
  const defaultExport = sourceFile.getDefaultExportSymbol();

  if (!defaultExport) {
    return false;
  }

  const declaration = defaultExport.getDeclarations()[0];

  if (!declaration) {
    return false;
  }

  // Check if it's a function
  if (Node.isFunctionDeclaration(declaration) || Node.isVariableDeclaration(declaration)) {
    // For variable declarations, check if it's an arrow function or function expression
    if (Node.isVariableDeclaration(declaration)) {
      const initializer = declaration.getInitializer();
      if (
        initializer &&
        (Node.isArrowFunction(initializer) || Node.isFunctionExpression(initializer))
      ) {
        // Check if it's async
        if (initializer.isAsync()) {
          // Check parameters
          const parameters = initializer.getParameters();
          if (parameters.length >= 2) {
            return true; // Has required signature (at least 2 params)
          }
        }
      }
    } else if (Node.isFunctionDeclaration(declaration)) {
      // Check if it's async
      if (declaration.isAsync()) {
        const parameters = declaration.getParameters();
        if (parameters.length >= 2) {
          return true; // Has required signature
        }
      }
    }
  }

  return false;
}

/**
 * Check for dangerous imports
 */
function checkDangerousImports(
  sourceFile: SourceFile,
  errors: ValidationError[],
  warnings: string[]
): void {
  const dangerousImports = [
    "eval",
    "Function",
    "child_process",
    "fs",
    "path",
    "os",
    "crypto", // Unless through SDK
  ];

  sourceFile.getImportDeclarations().forEach((importDecl) => {
    const moduleSpecifier = importDecl.getModuleSpecifierValue();
    
    for (const dangerous of dangerousImports) {
      if (moduleSpecifier.includes(dangerous)) {
        const start = importDecl.getStart();
        const lineAndColumn = sourceFile.getLineAndColumnAtPos(start);

        errors.push({
          line: lineAndColumn.line,
          column: lineAndColumn.column,
          message: `Dangerous import detected: ${moduleSpecifier}`,
          code: "DANGEROUS_IMPORT",
        });
      }
    }
  });
}

/**
 * Check for filesystem access
 */
function checkFilesystemAccess(
  sourceFile: SourceFile,
  errors: ValidationError[]
): void {
  const fsPatterns = [
    "readFile",
    "writeFile",
    "readdir",
    "mkdir",
    "rmdir",
    "unlink",
    "fs.",
  ];

  sourceFile.forEachDescendant((node) => {
    const text = node.getText();
    for (const pattern of fsPatterns) {
      if (text.includes(pattern)) {
        const start = node.getStart();
        const lineAndColumn = sourceFile.getLineAndColumnAtPos(start);

        errors.push({
          line: lineAndColumn.line,
          column: lineAndColumn.column,
          message: `Filesystem access detected: ${pattern}`,
          code: "FILESYSTEM_ACCESS",
        });
      }
    }
  });
}

/**
 * Check for network access outside SDK
 */
function checkNetworkAccess(
  sourceFile: SourceFile,
  errors: ValidationError[],
  warnings: string[]
): void {
  // Allow fetch through SDK only
  const hasFetch = sourceFile.getText().includes("fetch");
  
  if (hasFetch) {
    // Check if it's imported from SDK
    const imports = sourceFile.getImportDeclarations();
    const hasSdkImport = imports.some((imp) =>
      imp.getModuleSpecifierValue().includes("@/lib/integrations")
    );

    if (!hasSdkImport) {
      warnings.push(
        "Direct fetch() usage detected. Use integration SDK instead."
      );
    }
  }
}

