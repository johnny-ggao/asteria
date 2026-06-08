import { z } from "zod";
import { Iso8601Schema } from "./index";

export const ChatBgSchema = z.enum(["plain", "dots", "grid"]);
export const LangSchema = z.enum(["zh", "en", "ja"]);
export const McpConfirmModeSchema = z.enum(["off", "risky", "all"]);

export const GeneralPreferencesSchema = z
  .object({
    lang: LangSchema,
    chatBg: ChatBgSchema,
    sidebarGlass: z.boolean(),
    composerShrink: z.boolean(),
  })
  .strict();
export type GeneralPreferences = z.infer<typeof GeneralPreferencesSchema>;

export const BrowserLimitsSchema = z
  .object({
    maxOpenPages: z.number().int().positive().max(200),
    maxRetainedPages: z.number().int().nonnegative().max(200),
  })
  .strict();
export type BrowserLimits = z.infer<typeof BrowserLimitsSchema>;

export const McpGlobalSchema = z
  .object({
    confirmMode: McpConfirmModeSchema,
    toolTimeoutSec: z.number().int().positive().max(600),
  })
  .strict();
export type McpGlobal = z.infer<typeof McpGlobalSchema>;

// HH:MM format (00:00 – 23:59)
const HhMmSchema = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);

export const DndSchema = z
  .object({
    enabled: z.boolean(),
    from: HhMmSchema,
    to: HhMmSchema,
  })
  .strict();
export type Dnd = z.infer<typeof DndSchema>;

export const NotificationsSchema = z
  .object({
    taskDone: z.boolean(),
    toolConfirm: z.boolean(),
    bgFail: z.boolean(),
    newVersion: z.boolean(),
    dnd: DndSchema,
  })
  .strict();
export type Notifications = z.infer<typeof NotificationsSchema>;

export const HistoryRetentionSchema = z.enum(["30d", "90d", "1y", "forever"]);
export type HistoryRetention = z.infer<typeof HistoryRetentionSchema>;

export const PrivacyDataSchema = z
  .object({
    historyRetention: HistoryRetentionSchema,
    improveModel: z.boolean(),
    crashReport: z.boolean(),
  })
  .strict();
export type PrivacyData = z.infer<typeof PrivacyDataSchema>;

const DEFAULT_NOTIFICATIONS: Notifications = {
  taskDone: true,
  toolConfirm: true,
  bgFail: true,
  newVersion: false,
  dnd: { enabled: false, from: "22:00", to: "08:00" },
};

const DEFAULT_PRIVACY_DATA: PrivacyData = {
  historyRetention: "90d",
  improveModel: false,
  crashReport: true,
};

export const AppPreferencesSchema = z
  .object({
    general: GeneralPreferencesSchema,
    browserLimits: BrowserLimitsSchema,
    mcpGlobal: McpGlobalSchema,
    notifications: NotificationsSchema.optional().default(DEFAULT_NOTIFICATIONS),
    privacyData: PrivacyDataSchema.optional().default(DEFAULT_PRIVACY_DATA),
    updatedAt: Iso8601Schema,
  })
  .strict();
export type AppPreferences = z.infer<typeof AppPreferencesSchema>;

export const UpdateAppPreferencesSchema = z
  .object({
    general: GeneralPreferencesSchema.partial().optional(),
    browserLimits: BrowserLimitsSchema.partial().optional(),
    mcpGlobal: McpGlobalSchema.partial().optional(),
    notifications: NotificationsSchema.partial().optional(),
    privacyData: PrivacyDataSchema.partial().optional(),
  })
  .strict();
export type UpdateAppPreferences = z.infer<typeof UpdateAppPreferencesSchema>;

export const DEFAULT_APP_PREFERENCES: Omit<AppPreferences, "updatedAt"> = {
  general: { lang: "zh", chatBg: "plain", sidebarGlass: true, composerShrink: false },
  browserLimits: { maxOpenPages: 20, maxRetainedPages: 10 },
  mcpGlobal: { confirmMode: "risky", toolTimeoutSec: 30 },
  notifications: DEFAULT_NOTIFICATIONS,
  privacyData: DEFAULT_PRIVACY_DATA,
};
