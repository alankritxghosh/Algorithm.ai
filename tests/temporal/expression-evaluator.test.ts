/**
 * Expression Evaluator Tests
 * 
 * Tests for the deterministic expression evaluator used in Temporal workflows.
 */

import { describe, it } from "mocha";
import { expect } from "chai";
import {
  evaluateExpression,
  evaluateCondition,
  validateExpression,
} from "@/temporal/utils/evaluateExpression";

describe("Expression Evaluator", () => {
  describe("evaluateExpression", () => {
    it("should evaluate simple arithmetic expressions", () => {
      const result = evaluateExpression("1 + 2", {});
      expect(result).to.equal(3);
    });

    it("should evaluate comparisons", () => {
      const result = evaluateExpression("5 > 3", {});
      expect(result).to.equal(true);
    });

    it("should evaluate logical operators", () => {
      const result = evaluateExpression("true && false", {});
      expect(result).to.equal(false);
    });

    it("should use context variables", () => {
      const result = evaluateExpression("x + y", { x: 5, y: 3 });
      expect(result).to.equal(8);
    });

    it("should handle nested object access", () => {
      const result = evaluateExpression("step.output.count", {
        step: { output: { count: 10 } },
      });
      expect(result).to.equal(10);
    });

    it("should throw on invalid syntax", () => {
      expect(() => {
        evaluateExpression("invalid syntax !@#$", {});
      }).to.throw();
    });

    it("should throw on missing variables", () => {
      expect(() => {
        evaluateExpression("undefinedVar + 1", {});
      }).to.throw();
    });
  });

  describe("evaluateCondition", () => {
    it("should return boolean for true conditions", () => {
      const result = evaluateCondition("5 > 3", {});
      expect(result).to.equal(true);
    });

    it("should return boolean for false conditions", () => {
      const result = evaluateCondition("3 > 5", {});
      expect(result).to.equal(false);
    });

    it("should use step outputs in conditions", () => {
      const outputs = {
        step1: { count: 10 },
        step2: { count: 5 },
      };
      const result = evaluateCondition("step1.count > step2.count", outputs);
      expect(result).to.equal(true);
    });

    it("should throw on invalid expressions", () => {
      expect(() => {
        evaluateCondition("invalid !@#$", {});
      }).to.throw();
    });
  });

  describe("validateExpression", () => {
    it("should validate correct expressions", () => {
      const result = validateExpression("x + y");
      expect(result.valid).to.equal(true);
      expect(result.error).to.be.undefined;
    });

    it("should reject invalid expressions", () => {
      const result = validateExpression("invalid !@#$");
      expect(result.valid).to.equal(false);
      expect(result.error).to.be.a("string");
    });

    it("should reject empty expressions", () => {
      const result = validateExpression("");
      expect(result.valid).to.equal(false);
      expect(result.error).to.include("empty");
    });
  });
});

