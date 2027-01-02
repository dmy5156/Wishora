export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      media_assets: {
        Row: {
          created_at: string
          id: string
          mime_type: string
          object_key: string
          original_filename: string
          owner_id: string
          project_id: string
          reference_id: string
          size_bytes: number
          status: string
          verifying_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mime_type: string
          object_key: string
          original_filename: string
          owner_id: string
          project_id: string
          reference_id: string
          size_bytes: number
          status?: string
          verifying_at?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          mime_type?: string
          object_key?: string
          original_filename?: string
          owner_id?: string
          project_id?: string
          reference_id?: string
          size_bytes?: number
          status?: string
          verifying_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "media_assets_project_id_owner_id_fkey"
            columns: ["project_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "owner_id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          id: string
          storage_quota_bytes: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id: string
          storage_quota_bytes?: number | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          storage_quota_bytes?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      project_versions: {
        Row: {
          config: NonNullable<Json>
          created_at: string
          id: string
          project_id: string
          schema_version: number
          version_number: number
        }
        ComputedFields: never
        Insert: {
          config: NonNullable<Json>
          created_at?: string
          id?: string
          project_id: string
          schema_version: number
          version_number: number
        }
        Update: {
          config?: NonNullable<Json>
          created_at?: string
          id?: string
          project_id?: string
          schema_version?: number
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "project_versions_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          config: NonNullable<Json>
          created_at: string
          id: string
          owner_id: string
          revision: number
          schema_version: number
          status: string
          template_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          config: NonNullable<Json>
          created_at?: string
          id?: string
          owner_id: string
          revision?: number
          schema_version: number
          status?: string
          template_id: string
          title: string
          updated_at?: string
        }
        Update: {
          config?: NonNullable<Json>
          created_at?: string
          id?: string
          owner_id?: string
          revision?: number
          schema_version?: number
          status?: string
          template_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "templates"
            referencedColumns: ["id"]
          },
        ]
      }
      publication_media: {
        Row: {
          handle: string
          media_asset_id: string
          mime_type: string
          publication_version_id: string
          size_bytes: number
        }
        ComputedFields: never
        Insert: {
          handle: string
          media_asset_id: string
          mime_type: string
          publication_version_id: string
          size_bytes: number
        }
        Update: {
          handle?: string
          media_asset_id?: string
          mime_type?: string
          publication_version_id?: string
          size_bytes?: number
        }
        Relationships: [
          {
            foreignKeyName: "publication_media_media_asset_id_fkey"
            columns: ["media_asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "publication_media_publication_version_id_fkey"
            columns: ["publication_version_id"]
            isOneToOne: false
            referencedRelation: "publication_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      publication_versions: {
        Row: {
          config: NonNullable<Json>
          created_at: string
          id: string
          publication_id: string
          schema_version: number
          source_project_revision: number
          version_number: number
        }
        ComputedFields: never
        Insert: {
          config: NonNullable<Json>
          created_at?: string
          id?: string
          publication_id: string
          schema_version: number
          source_project_revision: number
          version_number: number
        }
        Update: {
          config?: NonNullable<Json>
          created_at?: string
          id?: string
          publication_id?: string
          schema_version?: number
          source_project_revision?: number
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "publication_versions_publication_id_fkey"
            columns: ["publication_id"]
            isOneToOne: false
            referencedRelation: "publications"
            referencedColumns: ["id"]
          },
        ]
      }
      publications: {
        Row: {
          active_version_id: string | null
          first_published_at: string
          generation: number
          id: string
          project_id: string
          slug: string
          status: string
          unpublished_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active_version_id?: string | null
          first_published_at?: string
          generation: number
          id?: string
          project_id: string
          slug: string
          status: string
          unpublished_at?: string | null
          updated_at?: string
        }
        Update: {
          active_version_id?: string | null
          first_published_at?: string
          generation?: number
          id?: string
          project_id?: string
          slug?: string
          status?: string
          unpublished_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "active_belongs_to_publication"
            columns: ["id", "active_version_id"]
            isOneToOne: false
            referencedRelation: "publication_versions"
            referencedColumns: ["publication_id", "id"]
          },
          {
            foreignKeyName: "publications_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: true
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      templates: {
        Row: {
          created_at: string
          default_config: NonNullable<Json>
          description: string | null
          id: string
          is_active: boolean
          is_premium: boolean
          name: string
          occasion_type: string
          schema_version: number
          slug: string
          thumbnail_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          default_config: NonNullable<Json>
          description?: string | null
          id: string
          is_active?: boolean
          is_premium?: boolean
          name: string
          occasion_type: string
          schema_version: number
          slug: string
          thumbnail_url?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          default_config?: NonNullable<Json>
          description?: string | null
          id?: string
          is_active?: boolean
          is_premium?: boolean
          name?: string
          occasion_type?: string
          schema_version?: number
          slug?: string
          thumbnail_url?: string | null
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      change_publication: {
        Args: {
          actor: string
          approvals: Json
          command: Json
          request_id: string
          snapshot: Json
          target: string
        }
        Returns: Json
      }
      my_invitation_views: { Args: Record<PropertyKey, never>; Returns: Json }
      my_publications: {
        Args: { targets: string[] }
        Returns: {
          project_id: string
          revision: number
          status: string
        }[]
      }
      publication_review: {
        Args: { actor: string; candidate?: string; target: string }
        Returns: Json
      }
      publication_state: {
        Args: { actor: string; request_id?: string; target: string }
        Returns: Json
      }
      read_publication: { Args: { requested_slug: string }; Returns: Json }
      record_invitation_view: {
        Args: { requested_slug: string }
        Returns: undefined
      }
      remove_unused_media: {
        Args: { actor: string; asset: string; target: string }
        Returns: string
      }
      reserve_media: {
        Args: {
          actor: string
          bytes: number
          default_quota: number
          filename: string
          mime: string
          reference: string
          target: string
        }
        Returns: {
          created_at: string
          id: string
          mime_type: string
          object_key: string
          original_filename: string
          owner_id: string
          project_id: string
          reference_id: string
          size_bytes: number
          status: string
          verifying_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "media_assets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      resolve_publication_media: {
        Args: { requested_handle: string; requested_slug: string }
        Returns: Json
      }
      save_project: {
        Args: {
          actor: string
          document: Json
          expected_revision: number
          project_title: string
          target_id?: string
        }
        Returns: {
          config: NonNullable<Json>
          created_at: string
          id: string
          owner_id: string
          revision: number
          schema_version: number
          status: string
          template_id: string
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "projects"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
