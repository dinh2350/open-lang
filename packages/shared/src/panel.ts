import { z } from 'zod';

/**
 * The RPC method the Agent calls on the Member's browser to show or hide the
 * side panel. The Agent's `setPanel` tool calls it; the lesson screen
 * registers it.
 */
export const PANEL_RPC_METHOD = 'setPanel';

/**
 * What the side panel can be set to: the transcript (Cuộc nói), the Notes
 * (Ghi chú), or closed.
 */
export const PANEL_VALUES = ['transcript', 'notes', 'closed'] as const;

export const panelSchema = z.enum(PANEL_VALUES);

export type Panel = z.infer<typeof panelSchema>;

/**
 * The payload of the RPC call, and the arguments of the Agent's `setPanel`
 * tool: the Agent writes it, the browser checks it.
 */
export const panelRequestSchema = z.object({ panel: panelSchema });

export type PanelRequest = z.infer<typeof panelRequestSchema>;
