/**
 * Integration Handlers Index
 * 
 * Re-exports all integration handlers for easy importing.
 */

export { executeOpenAI, testOpenAIConnection } from "./openai";
export type { OpenAIAction } from "./openai";

export { executeGoogle, testGoogleConnection } from "./google";
export type { GoogleAction } from "./google";

export { executeSlack, testSlackConnection } from "./slack";
export type { SlackAction } from "./slack";

export { executeGmail, testGmailConnection } from "./gmail";
export type { GmailAction } from "./gmail";

export { executeNotion, testNotionConnection } from "./notion";
export type { NotionAction } from "./notion";

export { executeSheets, testSheetsConnection } from "./sheets";
export type { SheetsAction } from "./sheets";

export { executeCustomHttp, testCustomHttpConnection } from "./custom-http";
export type { CustomHttpAction } from "./custom-http";
