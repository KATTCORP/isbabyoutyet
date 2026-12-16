import { v } from "convex/values";
import { MCP_CALL_OUTCOMES, MCP_TOOLS } from "../src/mcpTokens";

/** One of `MCP_TOOLS`. */
export const mcpToolNameValidator = v.union(...MCP_TOOLS.map((tool) => v.literal(tool)));

/** One of `MCP_CALL_OUTCOMES`. */
export const mcpCallOutcomeValidator = v.union(
  ...MCP_CALL_OUTCOMES.map((outcome) => v.literal(outcome)),
);
