/**
 * Agent Runtime Execution Wrapper
 * 
 * Provides a safe execution environment for agent code with:
 * - Input/output validation
 * - Timeout enforcement
 * - Memory limits
 * - Error handling
 */

import type { AgentInput, AgentOutput, AgentContext } from "../contracts/AgentRuntime";
import { executeSandboxedCode } from "@/lib/sandbox/executor";
import { z } from "zod";

/**
 * Agent execution options
 */
export interface AgentExecutionOptions {
  /**
   * Execution timeout in milliseconds (default: 30000)
   */
  timeout?: number;
  
  /**
   * Memory limit in MB (default: 128)
   */
  memoryLimit?: number;
  
  /**
   * Input validation schema
   */
  inputSchema?: z.ZodSchema;
  
  /**
   * Output validation schema
   */
  outputSchema?: z.ZodSchema;
}

/**
 * Execute agent code with validation and safety constraints
 */
export async function executeAgent(
  code: string,
  input: AgentInput,
  context: AgentContext,
  options: AgentExecutionOptions = {}
): Promise<AgentOutput> {
  const {
    timeout = 30000,
    memoryLimit = 128,
    inputSchema,
    outputSchema,
  } = options;

  // Validate input if schema provided
  if (inputSchema) {
    try {
      inputSchema.parse(input);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return {
          success: false,
          error: `Input validation failed: ${error.errors.map(e => `${e.path.join(".")}: ${e.message}`).join("; ")}`,
        };
      }
      return {
        success: false,
        error: `Input validation failed: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }

  // Wrap code in execution function
  const wrappedCode = `
    ${code}
    
    // Execute the default export
    if (typeof default !== 'undefined') {
      return await default(input, context);
    } else {
      throw new Error('No default export found in agent code');
    }
  `;

  try {
    // Execute in sandbox with timeout and memory limits
    const result = await executeSandboxedCode<AgentOutput>(
      wrappedCode,
      { input, context },
      {
        timeout,
        memoryLimit,
        enableConsole: true,
      }
      );

    if (!result.success) {
      return {
        success: false,
        error: result.error || "Agent execution failed",
      };
    }

    const output = result.output;

    // Validate output if schema provided
    if (outputSchema && output) {
      try {
        const validatedOutput = outputSchema.parse(output);
        return {
          success: true,
          output: validatedOutput,
        };
      } catch (error) {
        if (error instanceof z.ZodError) {
          return {
            success: false,
            error: `Output validation failed: ${error.errors.map(e => `${e.path.join(".")}: ${e.message}`).join("; ")}`,
          };
        }
        return {
          success: false,
          error: `Output validation failed: ${error instanceof Error ? error.message : String(error)}`,
        };
      }
    }

    return {
      success: true,
      output,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown execution error",
    };
  }
}

