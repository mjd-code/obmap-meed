/**
 * Dedicated global facade for `useWorkspaceStore` so lazy workspace/collaboration
 * chunks can access it without pulling `useWorkspaceStore` into the initial entry
 * bundle via `@/global/stores`.
 */
export { useWorkspaceStore } from "@/domains/workspace/shared/stores/useWorkspaceStore";
