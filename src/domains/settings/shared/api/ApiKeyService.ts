/**
 * ApiKeyService - Frozen external REST/MCP PAT service (`ADR-0026`).
 *
 * External REST/MCP API endpoints are scheduled for Sidra Fase 5 (`v0.8.0`).
 * Key issuance and validation remain disabled until those endpoints exist.
 */

import { supabase } from "@/global/api/supabaseClient";
import type { Json } from "@/global/api/supabaseTypes";

export const EXTERNAL_API_FROZEN = true;
const FROZEN_API_MESSAGE = 'External REST/MCP API keys are frozen until Sidra v0.8.0.';

export interface ApiKey {
  id: string;
  name: string;
  key_prefix: string;
  permissions: string[];
  last_used_at: string | null;
  expires_at: string | null;
  is_active: boolean;
  created_at: string;
}

export interface ApiKeyWithSecret extends ApiKey {
  secret: string; // Only returned on creation
}

export type ApiKeyPermission = 'read' | 'write' | 'delete' | 'admin';

export class ApiKeyService {
  /**
   * Generate a secure random API key
   */
  private generateApiKey(): { key: string; prefix: string } {
    const array = new Uint8Array(32);
    crypto.getRandomValues(array);
    const key = Array.from(array)
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
    
    return {
      key: `sidra_pat_${key}`,
      prefix: `sidra_pat_${key.slice(0, 8)}...`,
    };
  }

  /**
   * Hash an API key for secure storage
   */
  private async hashKey(key: string): Promise<string> {
    const encoder = new TextEncoder();
    const data = encoder.encode(key);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  /**
   * Get all API keys for the current user (without secrets)
   */
  async getApiKeys(): Promise<{ data: ApiKey[] | null; error: Error | null }> {
    const { data, error } = await supabase
      .from('user_api_keys')
      .select('id, name, key_prefix, permissions, last_used_at, expires_at, is_active, created_at')
      .order('created_at', { ascending: false });

    if (error) {
      return { data: null, error: new Error(error.message) };
    }

    const keys: ApiKey[] = (data || []).map(key => ({
      id: key.id,
      name: key.name,
      key_prefix: key.key_prefix,
      permissions: (key.permissions as string[]) || ['read'],
      last_used_at: key.last_used_at,
      expires_at: key.expires_at,
      is_active: key.is_active,
      created_at: key.created_at,
    }));

    return { data: keys, error: null };
  }

  /**
   * Create a new API key
   * The full key is only returned once on creation
   */
  async createApiKey(
    _name: string,
    _permissions: ApiKeyPermission[] = ['read'],
    _expiresInDays?: number
  ): Promise<{ data: ApiKeyWithSecret | null; error: Error | null }> {
    return { data: null, error: new Error(FROZEN_API_MESSAGE) };
  }

  /**
   * Revoke an API key
   */
  async revokeApiKey(keyId: string): Promise<{ error: Error | null }> {
    const { error } = await supabase
      .from('user_api_keys')
      .update({ is_active: false })
      .eq('id', keyId);

    if (error) {
      return { error: new Error(error.message) };
    }

    return { error: null };
  }

  /**
   * Delete an API key permanently
   */
  async deleteApiKey(keyId: string): Promise<{ error: Error | null }> {
    const { error } = await supabase
      .from('user_api_keys')
      .delete()
      .eq('id', keyId);

    if (error) {
      return { error: new Error(error.message) };
    }

    return { error: null };
  }

  /**
   * Update API key permissions or expiration
   */
  async updateApiKey(
    keyId: string,
    updates: {
      name?: string;
      permissions?: ApiKeyPermission[];
      expires_at?: string | null;
      is_active?: boolean;
    }
  ): Promise<{ error: Error | null }> {
    const updateData: Record<string, unknown> = {};
    if (updates.name !== undefined) updateData.name = updates.name;
    if (updates.permissions !== undefined) updateData.permissions = updates.permissions as unknown as Json;
    if (updates.expires_at !== undefined) updateData.expires_at = updates.expires_at;
    if (updates.is_active !== undefined) updateData.is_active = updates.is_active;

    const { error } = await supabase
      .from('user_api_keys')
      .update(updateData as never)
      .eq('id', keyId);

    if (error) {
      return { error: new Error(error.message) };
    }

    return { error: null };
  }

  /**
   * Validate an API key and return user ID if valid
   * This should be called from an edge function for security
   */
  async validateApiKey(_key: string): Promise<{ 
    valid: boolean; 
    userId?: string; 
    permissions?: string[];
    error?: string;
  }> {
    void this.generateApiKey;
    void this.hashKey;
    return { valid: false, error: FROZEN_API_MESSAGE };
  }
}

export const apiKeyService = new ApiKeyService();
