export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          id: string
          metadata: Json
          resource_id: string
          resource_type: string
        }
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          id?: string
          metadata?: Json
          resource_id: string
          resource_type: string
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          id?: string
          metadata?: Json
          resource_id?: string
          resource_type?: string
        }
        Relationships: []
      }
      course_enrollments: {
        Row: {
          course_work_id: string
          enrolled_at: string
          id: string
          last_active_at: string
          slot_status: Database["public"]["Enums"]["enrollment_slot_status"]
          updated_at: string
          user_id: string
        }
        Insert: {
          course_work_id: string
          enrolled_at?: string
          id?: string
          last_active_at?: string
          slot_status?: Database["public"]["Enums"]["enrollment_slot_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          course_work_id?: string
          enrolled_at?: string
          id?: string
          last_active_at?: string
          slot_status?: Database["public"]["Enums"]["enrollment_slot_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_enrollments_course_work_id_fkey"
            columns: ["course_work_id"]
            isOneToOne: false
            referencedRelation: "published_works"
            referencedColumns: ["id"]
          },
        ]
      }
      cross_vault_citations: {
        Row: {
          context_excerpt: string
          created_at: string
          created_by: string
          id: string
          relation_type: Database["public"]["Enums"]["citation_relation_type"]
          source_work_id: string
          target_work_id: string
        }
        Insert: {
          context_excerpt?: string
          created_at?: string
          created_by: string
          id?: string
          relation_type?: Database["public"]["Enums"]["citation_relation_type"]
          source_work_id: string
          target_work_id: string
        }
        Update: {
          context_excerpt?: string
          created_at?: string
          created_by?: string
          id?: string
          relation_type?: Database["public"]["Enums"]["citation_relation_type"]
          source_work_id?: string
          target_work_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cross_vault_citations_source_work_id_fkey"
            columns: ["source_work_id"]
            isOneToOne: false
            referencedRelation: "published_works"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cross_vault_citations_target_work_id_fkey"
            columns: ["target_work_id"]
            isOneToOne: false
            referencedRelation: "published_works"
            referencedColumns: ["id"]
          },
        ]
      }
      learner_progress: {
        Row: {
          artifact_work_id: string | null
          course_work_id: string
          created_at: string
          id: string
          last_reinforced_at: string
          mastery_tier: Database["public"]["Enums"]["mastery_tier"]
          unit_slug: string
          updated_at: string
          user_id: string
          verification_source: Database["public"]["Enums"]["mastery_verification_source"]
          verified_by: string | null
        }
        Insert: {
          artifact_work_id?: string | null
          course_work_id: string
          created_at?: string
          id?: string
          last_reinforced_at?: string
          mastery_tier?: Database["public"]["Enums"]["mastery_tier"]
          unit_slug: string
          updated_at?: string
          user_id: string
          verification_source?: Database["public"]["Enums"]["mastery_verification_source"]
          verified_by?: string | null
        }
        Update: {
          artifact_work_id?: string | null
          course_work_id?: string
          created_at?: string
          id?: string
          last_reinforced_at?: string
          mastery_tier?: Database["public"]["Enums"]["mastery_tier"]
          unit_slug?: string
          updated_at?: string
          user_id?: string
          verification_source?: Database["public"]["Enums"]["mastery_verification_source"]
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "learner_progress_artifact_work_id_fkey"
            columns: ["artifact_work_id"]
            isOneToOne: false
            referencedRelation: "published_works"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learner_progress_course_work_id_fkey"
            columns: ["course_work_id"]
            isOneToOne: false
            referencedRelation: "published_works"
            referencedColumns: ["id"]
          },
        ]
      }
      note_links: {
        Row: {
          created_at: string
          id: string
          source_note_id: string
          target_note_id: string | null
          target_slug: string
          vault_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          source_note_id: string
          target_note_id?: string | null
          target_slug: string
          vault_id: string
        }
        Update: {
          created_at?: string
          id?: string
          source_note_id?: string
          target_note_id?: string | null
          target_slug?: string
          vault_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "note_links_source_note_id_fkey"
            columns: ["source_note_id"]
            isOneToOne: false
            referencedRelation: "notes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "note_links_target_note_id_fkey"
            columns: ["target_note_id"]
            isOneToOne: false
            referencedRelation: "notes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "note_links_vault_id_fkey"
            columns: ["vault_id"]
            isOneToOne: false
            referencedRelation: "user_vaults"
            referencedColumns: ["id"]
          },
        ]
      }
      note_revisions: {
        Row: {
          content: string
          created_at: string
          created_by: string
          diff_summary: string | null
          frontmatter: Json
          id: string
          note_id: string
          title: string
          version: number
        }
        Insert: {
          content: string
          created_at?: string
          created_by: string
          diff_summary?: string | null
          frontmatter?: Json
          id?: string
          note_id: string
          title: string
          version: number
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string
          diff_summary?: string | null
          frontmatter?: Json
          id?: string
          note_id?: string
          title?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "note_revisions_note_id_fkey"
            columns: ["note_id"]
            isOneToOne: false
            referencedRelation: "notes"
            referencedColumns: ["id"]
          },
        ]
      }
      notes: {
        Row: {
          author_id: string
          content: string
          created_at: string
          depth?: number
          frontmatter: Json
          id: string
          local_node_id?: string | null
          node_type?: string
          parent_local_id?: string | null
          parent_note_id?: string | null
          published_at: string | null
          slug: string
          status: Database["public"]["Enums"]["note_status"]
          title: string
          updated_at: string
          vault_id: string
          version: number
        }
        Insert: {
          author_id: string
          content?: string
          created_at?: string
          depth?: number
          frontmatter?: Json
          id?: string
          local_node_id?: string | null
          node_type?: string
          parent_local_id?: string | null
          parent_note_id?: string | null
          published_at?: string | null
          slug: string
          status?: Database["public"]["Enums"]["note_status"]
          title?: string
          updated_at?: string
          vault_id: string
          version?: number
        }
        Update: {
          author_id?: string
          content?: string
          created_at?: string
          depth?: number
          frontmatter?: Json
          id?: string
          local_node_id?: string | null
          node_type?: string
          parent_local_id?: string | null
          parent_note_id?: string | null
          published_at?: string | null
          slug?: string
          status?: Database["public"]["Enums"]["note_status"]
          title?: string
          updated_at?: string
          vault_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "notes_vault_id_fkey"
            columns: ["vault_id"]
            isOneToOne: false
            referencedRelation: "user_vaults"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          account_status: Database["public"]["Enums"]["account_status"]
          affiliation?: string | null
          avatar_url: string | null
          bio: string | null
          created_at: string
          display_name: string | null
          email: string | null
          email_verified: boolean
          full_name: string | null
          headline?: string | null
          id: string
          is_public: boolean
          last_login_attempt: string | null
          login_attempts: number
          orcid_id?: string | null
          preferences: Json | null
          updated_at: string
          user_id: string
          username: string | null
        }
        Insert: {
          account_status?: Database["public"]["Enums"]["account_status"]
          affiliation?: string | null
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string | null
          email?: string | null
          email_verified?: boolean
          full_name?: string | null
          headline?: string | null
          id?: string
          is_public?: boolean
          last_login_attempt?: string | null
          login_attempts?: number
          orcid_id?: string | null
          preferences?: Json | null
          updated_at?: string
          user_id: string
          username?: string | null
        }
        Update: {
          account_status?: Database["public"]["Enums"]["account_status"]
          affiliation?: string | null
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string | null
          email?: string | null
          email_verified?: boolean
          full_name?: string | null
          headline?: string | null
          id?: string
          is_public?: boolean
          last_login_attempt?: string | null
          login_attempts?: number
          orcid_id?: string | null
          preferences?: Json | null
          updated_at?: string
          user_id?: string
          username?: string | null
        }
        Relationships: []
      }
      published_works: {
        Row: {
          allow_citation: boolean
          allow_fork: boolean
          author_id: string
          content_sha256: string
          created_at: string
          curriculum_source_work_id: string | null
          excerpt: string | null
          id: string
          license: string
          public_format: Database["public"]["Enums"]["public_format"]
          published_at: string
          root_note_id: string | null
          slug: string
          snapshot_payload: Json
          title: string
          topic: string | null
          updated_at: string
          vault_id: string
          version_number: number
          visibility: string
          work_scope?: string
        }
        Insert: {
          allow_citation?: boolean
          allow_fork?: boolean
          author_id: string
          content_sha256: string
          created_at?: string
          curriculum_source_work_id?: string | null
          excerpt?: string | null
          id?: string
          license?: string
          public_format?: Database["public"]["Enums"]["public_format"]
          published_at?: string
          root_note_id?: string | null
          slug: string
          snapshot_payload?: Json
          title: string
          topic?: string | null
          updated_at?: string
          vault_id: string
          version_number?: number
          visibility?: string
          work_scope?: string
        }
        Update: {
          allow_citation?: boolean
          allow_fork?: boolean
          author_id?: string
          content_sha256?: string
          created_at?: string
          curriculum_source_work_id?: string | null
          excerpt?: string | null
          id?: string
          license?: string
          public_format?: Database["public"]["Enums"]["public_format"]
          published_at?: string
          root_note_id?: string | null
          slug?: string
          snapshot_payload?: Json
          title?: string
          topic?: string | null
          updated_at?: string
          vault_id?: string
          version_number?: number
          visibility?: string
          work_scope?: string
        }
        Relationships: [
          {
            foreignKeyName: "published_works_curriculum_source_work_id_fkey"
            columns: ["curriculum_source_work_id"]
            isOneToOne: false
            referencedRelation: "published_works"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "published_works_root_note_id_fkey"
            columns: ["root_note_id"]
            isOneToOne: false
            referencedRelation: "notes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "published_works_vault_id_fkey"
            columns: ["vault_id"]
            isOneToOne: false
            referencedRelation: "user_vaults"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invite_code: string
          invited_by: string
          status: string
        }
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email: string
          expires_at: string
          id?: string
          invite_code: string
          invited_by: string
          status?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invite_code?: string
          invited_by?: string
          status?: string
        }
        Relationships: []
      }
      platform_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Relationships: []
      }
      share_links: {
        Row: {
          created_at: string
          created_by: string
          expires_at: string | null
          id: string
          note_id: string | null
          revoked_at: string | null
          role: Database["public"]["Enums"]["vault_member_role"]
          token_hash: string
          vault_id: string
        }
        Insert: {
          created_at?: string
          created_by: string
          expires_at?: string | null
          id?: string
          note_id?: string | null
          revoked_at?: string | null
          role?: Database["public"]["Enums"]["vault_member_role"]
          token_hash: string
          vault_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          expires_at?: string | null
          id?: string
          note_id?: string | null
          revoked_at?: string | null
          role?: Database["public"]["Enums"]["vault_member_role"]
          token_hash?: string
          vault_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "share_links_note_id_fkey"
            columns: ["note_id"]
            isOneToOne: false
            referencedRelation: "notes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "share_links_vault_id_fkey"
            columns: ["vault_id"]
            isOneToOne: false
            referencedRelation: "user_vaults"
            referencedColumns: ["id"]
          },
        ]
      }
      user_api_keys: {
        Row: {
          created_at: string
          expires_at: string | null
          id: string
          is_active: boolean
          key_hash: string
          key_prefix: string
          last_used_at: string | null
          name: string
          permissions: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          key_hash: string
          key_prefix: string
          last_used_at?: string | null
          name: string
          permissions?: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          key_hash?: string
          key_prefix?: string
          last_used_at?: string | null
          name?: string
          permissions?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_follows: {
        Row: {
          created_at: string
          follower_id: string
          following_id: string
          id: string
        }
        Insert: {
          created_at?: string
          follower_id: string
          following_id: string
          id?: string
        }
        Update: {
          created_at?: string
          follower_id?: string
          following_id?: string
          id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_settings: {
        Row: {
          created_at: string
          data: Json
          device_id: string | null
          id: string
          section: string
          updated_at: string
          user_id: string
          vault_id: string | null
          version: number
        }
        Insert: {
          created_at?: string
          data?: Json
          device_id?: string | null
          id?: string
          section: string
          updated_at?: string
          user_id: string
          vault_id?: string | null
          version?: number
        }
        Update: {
          created_at?: string
          data?: Json
          device_id?: string | null
          id?: string
          section?: string
          updated_at?: string
          user_id?: string
          vault_id?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "user_settings_vault_id_fkey"
            columns: ["vault_id"]
            isOneToOne: false
            referencedRelation: "user_vaults"
            referencedColumns: ["id"]
          },
        ]
      }
      user_vaults: {
        Row: {
          backup_config: Json | null
          created_at: string
          default_license: string
          description: string | null
          encryption_key_hash: string | null
          graph_config: Json | null
          graph_data: Json
          id: string
          is_encrypted: boolean
          last_synced_at: string | null
          name: string
          slug?: string
          updated_at: string
          user_id: string
          visibility: string
        }
        Insert: {
          backup_config?: Json | null
          created_at?: string
          default_license?: string
          description?: string | null
          encryption_key_hash?: string | null
          graph_config?: Json | null
          graph_data?: Json
          id?: string
          is_encrypted?: boolean
          last_synced_at?: string | null
          name: string
          slug?: string
          updated_at?: string
          user_id: string
          visibility?: string
        }
        Update: {
          backup_config?: Json | null
          created_at?: string
          default_license?: string
          description?: string | null
          encryption_key_hash?: string | null
          graph_config?: Json | null
          graph_data?: Json
          id?: string
          is_encrypted?: boolean
          last_synced_at?: string | null
          name?: string
          slug?: string
          updated_at?: string
          user_id?: string
          visibility?: string
        }
        Relationships: []
      }
      username_redirects: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          old_username: string
          user_id: string
        }
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          old_username: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          old_username?: string
          user_id?: string
        }
        Relationships: []
      }
      vault_backups: {
        Row: {
          created_at: string
          id: string
          links: Json
          nodes: Json
          reason: string | null
          user_id: string
          vault_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          links?: Json
          nodes?: Json
          reason?: string | null
          user_id: string
          vault_id: string
        }
        Update: {
          created_at?: string
          id?: string
          links?: Json
          nodes?: Json
          reason?: string | null
          user_id?: string
          vault_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vault_backups_vault_id_fkey"
            columns: ["vault_id"]
            isOneToOne: false
            referencedRelation: "user_vaults"
            referencedColumns: ["id"]
          },
        ]
      }
      vault_branches: {
        Row: {
          auto_delete_on_merge: boolean
          created_at: string
          created_by: string
          id: string
          is_archived: boolean
          is_default: boolean
          is_protected: boolean
          name: string
          updated_at: string
          vault_id: string
        }
        Insert: {
          auto_delete_on_merge?: boolean
          created_at?: string
          created_by: string
          id?: string
          is_archived?: boolean
          is_default?: boolean
          is_protected?: boolean
          name: string
          updated_at?: string
          vault_id: string
        }
        Update: {
          auto_delete_on_merge?: boolean
          created_at?: string
          created_by?: string
          id?: string
          is_archived?: boolean
          is_default?: boolean
          is_protected?: boolean
          name?: string
          updated_at?: string
          vault_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vault_branches_vault_id_fkey"
            columns: ["vault_id"]
            isOneToOne: false
            referencedRelation: "user_vaults"
            referencedColumns: ["id"]
          },
        ]
      }
      vault_forks: {
        Row: {
          created_at: string
          detached_at: string | null
          fork_mode: Database["public"]["Enums"]["fork_mode"]
          forked_by: string
          forked_vault_id: string
          id: string
          source_work_id: string
          upstream_version_number: number
        }
        Insert: {
          created_at?: string
          detached_at?: string | null
          fork_mode?: Database["public"]["Enums"]["fork_mode"]
          forked_by: string
          forked_vault_id: string
          id?: string
          source_work_id: string
          upstream_version_number?: number
        }
        Update: {
          created_at?: string
          detached_at?: string | null
          fork_mode?: Database["public"]["Enums"]["fork_mode"]
          forked_by?: string
          forked_vault_id?: string
          id?: string
          source_work_id?: string
          upstream_version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "vault_forks_forked_vault_id_fkey"
            columns: ["forked_vault_id"]
            isOneToOne: true
            referencedRelation: "user_vaults"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vault_forks_source_work_id_fkey"
            columns: ["source_work_id"]
            isOneToOne: false
            referencedRelation: "published_works"
            referencedColumns: ["id"]
          },
        ]
      }
      vault_history: {
        Row: {
          created_at: string
          id: string
          snapshot: Json
          user_id: string
          vault_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          snapshot: Json
          user_id: string
          vault_id: string
        }
        Update: {
          created_at?: string
          id?: string
          snapshot?: Json
          user_id?: string
          vault_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vault_history_vault_id_fkey"
            columns: ["vault_id"]
            isOneToOne: false
            referencedRelation: "user_vaults"
            referencedColumns: ["id"]
          },
        ]
      }
      vault_members: {
        Row: {
          created_at: string
          id: string
          invited_by: string | null
          role: Database["public"]["Enums"]["vault_member_role"]
          updated_at: string
          user_id: string
          vault_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          invited_by?: string | null
          role?: Database["public"]["Enums"]["vault_member_role"]
          updated_at?: string
          user_id: string
          vault_id: string
        }
        Update: {
          created_at?: string
          id?: string
          invited_by?: string | null
          role?: Database["public"]["Enums"]["vault_member_role"]
          updated_at?: string
          user_id?: string
          vault_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vault_members_vault_id_fkey"
            columns: ["vault_id"]
            isOneToOne: false
            referencedRelation: "user_vaults"
            referencedColumns: ["id"]
          },
        ]
      }
      vcs_blobs: {
        Row: {
          blob_hash: string
          content_text: string
          created_at: string
          mime_type: string
          size_bytes: number
          vault_id: string
        }
        Insert: {
          blob_hash: string
          content_text: string
          created_at?: string
          mime_type?: string
          size_bytes?: number
          vault_id: string
        }
        Update: {
          blob_hash?: string
          content_text?: string
          created_at?: string
          mime_type?: string
          size_bytes?: number
          vault_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vcs_blobs_vault_id_fkey"
            columns: ["vault_id"]
            isOneToOne: false
            referencedRelation: "user_vaults"
            referencedColumns: ["id"]
          },
        ]
      }
      vcs_commit_items: {
        Row: {
          blob_hash: string
          change_type: string
          commit_id: string
          id: string
          item_type: string
          path: string
          size_bytes: number
          title: string
        }
        Insert: {
          blob_hash: string
          change_type?: string
          commit_id: string
          id?: string
          item_type?: string
          path: string
          size_bytes?: number
          title: string
        }
        Update: {
          blob_hash?: string
          change_type?: string
          commit_id?: string
          id?: string
          item_type?: string
          path?: string
          size_bytes?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "vcs_commit_items_blob_hash_fkey"
            columns: ["blob_hash"]
            isOneToOne: false
            referencedRelation: "vcs_blobs"
            referencedColumns: ["blob_hash"]
          },
          {
            foreignKeyName: "vcs_commit_items_commit_id_fkey"
            columns: ["commit_id"]
            isOneToOne: false
            referencedRelation: "vcs_commits"
            referencedColumns: ["id"]
          },
        ]
      }
      vcs_commits: {
        Row: {
          author_id: string
          branch_id: string
          commit_hash: string
          created_at: string
          id: string
          is_revert: boolean
          message: string
          parent_commit_id: string | null
          reverted_commit_id: string | null
          scope: string
          target_path: string | null
          vault_id: string
        }
        Insert: {
          author_id: string
          branch_id: string
          commit_hash: string
          created_at?: string
          id?: string
          is_revert?: boolean
          message: string
          parent_commit_id?: string | null
          reverted_commit_id?: string | null
          scope?: string
          target_path?: string | null
          vault_id: string
        }
        Update: {
          author_id?: string
          branch_id?: string
          commit_hash?: string
          created_at?: string
          id?: string
          is_revert?: boolean
          message?: string
          parent_commit_id?: string | null
          reverted_commit_id?: string | null
          scope?: string
          target_path?: string | null
          vault_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vcs_commits_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "vcs_commits_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "vault_branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vcs_commits_vault_id_fkey"
            columns: ["vault_id"]
            isOneToOne: false
            referencedRelation: "user_vaults"
            referencedColumns: ["id"]
          },
        ]
      }
      vcs_merge_requests: {
        Row: {
          author_id: string
          created_at: string
          description: string | null
          id: string
          merged_at: string | null
          merged_by: string | null
          source_branch_id: string
          status: string
          target_branch_id: string
          title: string
          updated_at: string
          vault_id: string
        }
        Insert: {
          author_id: string
          created_at?: string
          description?: string | null
          id?: string
          merged_at?: string | null
          merged_by?: string | null
          source_branch_id: string
          status?: string
          target_branch_id: string
          title: string
          updated_at?: string
          vault_id: string
        }
        Update: {
          author_id?: string
          created_at?: string
          description?: string | null
          id?: string
          merged_at?: string | null
          merged_by?: string | null
          source_branch_id?: string
          status?: string
          target_branch_id?: string
          title?: string
          updated_at?: string
          vault_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vcs_merge_requests_source_branch_id_fkey"
            columns: ["source_branch_id"]
            isOneToOne: false
            referencedRelation: "vault_branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vcs_merge_requests_target_branch_id_fkey"
            columns: ["target_branch_id"]
            isOneToOne: false
            referencedRelation: "vault_branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vcs_merge_requests_vault_id_fkey"
            columns: ["vault_id"]
            isOneToOne: false
            referencedRelation: "user_vaults"
            referencedColumns: ["id"]
          },
        ]
      }
      work_sparks: {
        Row: {
          created_at: string
          id: string
          note_excerpt: string | null
          spark_intent: Database["public"]["Enums"]["spark_intent"]
          target_note_slug: string | null
          user_id: string
          work_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          note_excerpt?: string | null
          spark_intent: Database["public"]["Enums"]["spark_intent"]
          target_note_slug?: string | null
          user_id: string
          work_id: string
        }
        Update: {
          created_at?: string
          id?: string
          note_excerpt?: string | null
          spark_intent?: Database["public"]["Enums"]["spark_intent"]
          target_note_slug?: string | null
          user_id?: string
          work_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_sparks_work_id_fkey"
            columns: ["work_id"]
            isOneToOne: false
            referencedRelation: "published_works"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      learner_mentor_status: {
        Row: {
          courses_taught_count: number
          downstream_forks_count: number
          incoming_citations_count: number
          is_mentor: boolean
          user_id: string
        }
        Relationships: []
      }
    }
    Functions: {
      can_access_resource: {
        Args: {
          _action: string
          _user_id: string | null
          _vault_id: string
        }
        Returns: boolean
      }
      can_read_vault: {
        Args: { p_user_id: string; p_vault_id: string }
        Returns: boolean
      }
      get_public_profile_by_handle: {
        Args: { p_handle: string }
        Returns: {
          account_status: string
          affiliation?: string | null
          avatar_url: string | null
          bio: string | null
          display_name: string | null
          full_name: string | null
          headline?: string | null
          is_public: boolean
          orcid_id?: string | null
          user_id: string
          username: string | null
        }[]
      }
      get_vault_role: {
        Args: { p_user_id: string; p_vault_id: string }
        Returns: string | null
      }
      has_vault_permission: {
        Args: {
          _required_role: Database["public"]["Enums"]["vault_member_role"]
          _vault_id: string
        }
        Returns: boolean
      }
      is_course_work_author: {
        Args: { p_course_work_id: string; p_user_id: string }
        Returns: boolean
      }
      is_superadmin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      lookup_user_by_email: {
        Args: { p_email: string }
        Returns: {
          avatar_url: string | null
          display_name: string | null
          email: string | null
          user_id: string
        }[]
      }
      resolve_username_redirect: {
        Args: { p_handle: string }
        Returns: {
          current_username: string | null
          expires_at: string
          old_username: string
          user_id: string
        }[]
      }
      search_collaborator_profiles: {
        Args: { p_query: string }
        Returns: {
          avatar_url: string | null
          display_name: string | null
          email: string | null
          user_id: string
        }[]
      }
      set_note_subtree_status: {
        Args: {
          p_root: string
          p_status: Database["public"]["Enums"]["note_status"]
        }
        Returns: number
      }
      shares_vault_with: {
        Args: { p_target_user_id: string }
        Returns: boolean
      }
    }
    Enums: {
      account_status: "pending_approval" | "approved" | "suspended"
      app_role: "superadmin" | "member"
      citation_relation_type: "cites" | "supports" | "refutes" | "extends"
      enrollment_slot_status: "active" | "parked" | "completed"
      fork_mode: "full" | "selective" | "remix"
      mastery_tier: "explored" | "synthesized" | "applied"
      mastery_verification_source: "self_directed_artifact" | "instructor_verified"
      note_status: "draft" | "in_review" | "published" | "archived"
      public_format: "atlas" | "publication" | "course" | "template"
      release_stage: "stage_1_partner" | "stage_2_community_beta" | "stage_3_commercial_ga"
      spark_intent: "clear_explanation" | "novel_connection" | "alternative_perspective" | "resource_tip"
      vault_member_role: "admin" | "editor" | "contributor" | "commenter" | "viewer" | "guest"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      account_status: ["pending_approval", "approved", "suspended"],
      app_role: ["superadmin", "member"],
      citation_relation_type: ["cites", "supports", "refutes", "extends"],
      enrollment_slot_status: ["active", "parked", "completed"],
      fork_mode: ["full", "selective", "remix"],
      mastery_tier: ["explored", "synthesized", "applied"],
      mastery_verification_source: ["self_directed_artifact", "instructor_verified"],
      note_status: ["draft", "in_review", "published", "archived"],
      public_format: ["atlas", "publication", "course", "template"],
      release_stage: ["stage_1_partner", "stage_2_community_beta", "stage_3_commercial_ga"],
      spark_intent: [
        "clear_explanation",
        "novel_connection",
        "alternative_perspective",
        "resource_tip",
      ],
      vault_member_role: ["admin", "editor", "contributor", "commenter", "viewer", "guest"],
    },
  },
} as const
