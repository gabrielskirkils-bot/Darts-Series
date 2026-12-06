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
      beers: {
        Row: {
          created_at: string
          id: string
          player_id: string
          tournament_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          player_id: string
          tournament_id: string
        }
        Update: {
          created_at?: string
          id?: string
          player_id?: string
          tournament_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "beers_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "beers_tournament_id_fkey"
            columns: ["tournament_id"]
            isOneToOne: false
            referencedRelation: "tournaments"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          created_at: string
          ends_at: string | null
          id: string
          name: string
          notes: string | null
          place: string | null
          registration_open: boolean
          starts_at: string
          tournament_id: string | null
        }
        Insert: {
          created_at?: string
          ends_at?: string | null
          id?: string
          name: string
          notes?: string | null
          place?: string | null
          registration_open?: boolean
          starts_at: string
          tournament_id?: string | null
        }
        Update: {
          created_at?: string
          ends_at?: string | null
          id?: string
          name?: string
          notes?: string | null
          place?: string | null
          registration_open?: boolean
          starts_at?: string
          tournament_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "events_tournament_id_fkey"
            columns: ["tournament_id"]
            isOneToOne: true
            referencedRelation: "tournaments"
            referencedColumns: ["id"]
          },
        ]
      }
      player_invites: {
        Row: {
          code: string
          created_at: string
          expires_at: string
          player_id: string
          used_at: string | null
          used_by: string | null
        }
        Insert: {
          code: string
          created_at?: string
          expires_at?: string
          player_id: string
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          expires_at?: string
          player_id?: string
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          p256dh: string
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          p256dh: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: []
      }
      registrations: {
        Row: {
          created_at: string
          event_id: string
          paid: boolean
          payment: string
          player_id: string
          plus_one: boolean
        }
        Insert: {
          created_at?: string
          event_id: string
          paid?: boolean
          payment: string
          player_id: string
          plus_one?: boolean
        }
        Update: {
          created_at?: string
          event_id?: string
          paid?: boolean
          payment?: string
          player_id?: string
          plus_one?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "registrations_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "registrations_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      elo_history: {
        Row: {
          match_id: string
          played_at: string
          player_id: string
          rating_after: number
          rating_before: number
          tournament_id: string
        }
        Insert: {
          match_id: string
          played_at: string
          player_id: string
          rating_after: number
          rating_before: number
          tournament_id: string
        }
        Update: {
          match_id?: string
          played_at?: string
          player_id?: string
          rating_after?: number
          rating_before?: number
          tournament_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "elo_history_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "elo_history_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "player_summary"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "elo_history_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "elo_history_tournament_id_fkey"
            columns: ["tournament_id"]
            isOneToOne: false
            referencedRelation: "tournaments"
            referencedColumns: ["id"]
          },
        ]
      }
      legs: {
        Row: {
          leg_no: number
          match_id: string
          starter: number
          winner: number | null
        }
        Insert: {
          leg_no: number
          match_id: string
          starter: number
          winner?: number | null
        }
        Update: {
          leg_no?: number
          match_id?: string
          starter?: number
          winner?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "legs_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      matches: {
        Row: {
          best_of: number
          board: number | null
          finished_at: string | null
          group_index: number | null
          id: string
          is_bye: boolean
          is_manual: boolean
          legs_p1: number
          legs_p2: number
          p1: string | null
          p2: string | null
          round: number
          slot: number
          sort_order: number
          stage: string
          start_score: number
          started_at: string | null
          status: string
          tournament_id: string
          updated_at: string
          winner_id: string | null
        }
        Insert: {
          best_of: number
          board?: number | null
          finished_at?: string | null
          group_index?: number | null
          id?: string
          is_bye?: boolean
          is_manual?: boolean
          legs_p1?: number
          legs_p2?: number
          p1?: string | null
          p2?: string | null
          round?: number
          slot?: number
          sort_order?: number
          stage: string
          start_score: number
          started_at?: string | null
          status?: string
          tournament_id: string
          updated_at?: string
          winner_id?: string | null
        }
        Update: {
          best_of?: number
          board?: number | null
          finished_at?: string | null
          group_index?: number | null
          id?: string
          is_bye?: boolean
          is_manual?: boolean
          legs_p1?: number
          legs_p2?: number
          p1?: string | null
          p2?: string | null
          round?: number
          slot?: number
          sort_order?: number
          stage?: string
          start_score?: number
          started_at?: string | null
          status?: string
          tournament_id?: string
          updated_at?: string
          winner_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "matches_p1_fkey"
            columns: ["p1"]
            isOneToOne: false
            referencedRelation: "player_summary"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_p1_fkey"
            columns: ["p1"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_p2_fkey"
            columns: ["p2"]
            isOneToOne: false
            referencedRelation: "player_summary"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_p2_fkey"
            columns: ["p2"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_tournament_id_fkey"
            columns: ["tournament_id"]
            isOneToOne: false
            referencedRelation: "tournaments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_winner_id_fkey"
            columns: ["winner_id"]
            isOneToOne: false
            referencedRelation: "player_summary"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_winner_id_fkey"
            columns: ["winner_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      organizers: {
        Row: {
          created_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      join_requests: {
        Row: {
          created_at: string
          email: string | null
          full_name: string
          nickname: string | null
          phone: string | null
          photo_path: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          full_name: string
          nickname?: string | null
          phone?: string | null
          photo_path?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string
          nickname?: string | null
          phone?: string | null
          photo_path?: string | null
          user_id?: string
        }
        Relationships: []
      }
      player_contacts: {
        Row: { phone: string; player_id: string; updated_at: string }
        Insert: { phone: string; player_id: string; updated_at?: string }
        Update: { phone?: string; player_id?: string; updated_at?: string }
        Relationships: [
          {
            foreignKeyName: "player_contacts_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: true
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      player_claims: {
        Row: {
          created_at: string
          email: string | null
          player_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          player_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          player_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_claims_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      players: {
        Row: {
          active: boolean
          beer_public: boolean
          created_at: string
          id: string
          name: string
          nickname: string | null
          photo_path: string | null
          user_id: string | null
        }
        Insert: {
          active?: boolean
          beer_public?: boolean
          created_at?: string
          id?: string
          name: string
          nickname?: string | null
          photo_path?: string | null
          user_id?: string | null
        }
        Update: {
          active?: boolean
          beer_public?: boolean
          created_at?: string
          id?: string
          name?: string
          nickname?: string | null
          photo_path?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      settings: {
        Row: {
          data: Json
          id: number
          updated_at: string
        }
        Insert: {
          data?: Json
          id?: number
          updated_at?: string
        }
        Update: {
          data?: Json
          id?: number
          updated_at?: string
        }
        Relationships: []
      }
      tournament_players: {
        Row: {
          group_index: number | null
          player_id: string
          seed: number
          tournament_id: string
        }
        Insert: {
          group_index?: number | null
          player_id: string
          seed: number
          tournament_id: string
        }
        Update: {
          group_index?: number | null
          player_id?: string
          seed?: number
          tournament_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tournament_players_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "player_summary"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tournament_players_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tournament_players_tournament_id_fkey"
            columns: ["tournament_id"]
            isOneToOne: false
            referencedRelation: "tournaments"
            referencedColumns: ["id"]
          },
        ]
      }
      tournament_results: {
        Row: {
          place: number
          player_id: string
          points: number
          tournament_id: string
        }
        Insert: {
          place: number
          player_id: string
          points: number
          tournament_id: string
        }
        Update: {
          place?: number
          player_id?: string
          points?: number
          tournament_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tournament_results_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "player_summary"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tournament_results_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tournament_results_tournament_id_fkey"
            columns: ["tournament_id"]
            isOneToOne: false
            referencedRelation: "tournaments"
            referencedColumns: ["id"]
          },
        ]
      }
      tournaments: {
        Row: {
          advance: number
          boards: number
          created_at: string
          date: string
          finished_at: string | null
          fmt: Json
          format: string
          group_count: number
          id: string
          ko: Json | null
          name: string
          season_id: string | null
          seeding: string
          status: string
          third_place: boolean
        }
        Insert: {
          advance?: number
          boards?: number
          created_at?: string
          date?: string
          finished_at?: string | null
          fmt: Json
          format: string
          group_count?: number
          id?: string
          ko?: Json | null
          name: string
          season_id?: string | null
          seeding?: string
          status?: string
          third_place?: boolean
        }
        Update: {
          advance?: number
          boards?: number
          created_at?: string
          date?: string
          finished_at?: string | null
          fmt?: Json
          format?: string
          group_count?: number
          id?: string
          ko?: Json | null
          name?: string
          season_id?: string | null
          seeding?: string
          status?: string
          third_place?: boolean
        }
        Relationships: []
      }
      visits: {
        Row: {
          bust: boolean
          created_at: string
          darts: number
          darts_at_double: number
          id: number
          is_checkout: boolean
          leg_no: number
          match_id: string
          player: number
          score: number
          seq: number
        }
        Insert: {
          bust?: boolean
          created_at?: string
          darts?: number
          darts_at_double?: number
          id?: never
          is_checkout?: boolean
          leg_no: number
          match_id: string
          player: number
          score: number
          seq: number
        }
        Update: {
          bust?: boolean
          created_at?: string
          darts?: number
          darts_at_double?: number
          id?: never
          is_checkout?: boolean
          leg_no?: number
          match_id?: string
          player?: number
          score?: number
          seq?: number
        }
        Relationships: [
          {
            foreignKeyName: "visits_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visits_match_id_leg_no_fkey"
            columns: ["match_id", "leg_no"]
            isOneToOne: false
            referencedRelation: "legs"
            referencedColumns: ["match_id", "leg_no"]
          },
        ]
      }
    }
    Views: {
      player_summary: {
        Row: {
          active: boolean | null
          created_at: string | null
          elo: number | null
          has_account: boolean | null
          has_entries: boolean | null
          id: string | null
          name: string | null
          nickname: string | null
          photo_path: string | null
          points: number | null
          tournaments: number | null
        }
        Relationships: []
      }
      player_tournament_beers: {
        Row: {
          beers: number | null
          last_at: string | null
          player_id: string | null
          tournament_id: string | null
        }
        Relationships: []
      }
      player_tournament_record: {
        Row: {
          legs_lost: number | null
          legs_won: number | null
          matches: number | null
          matches_won: number | null
          player_id: string | null
          tournament_id: string | null
        }
        Relationships: []
      }
      player_match_stats: {
        Row: {
          darts: number | null
          match_id: string | null
          player_id: string | null
          points: number | null
          tournament_id: string | null
        }
        Relationships: []
      }
      player_tournament_stats: {
        Row: {
          best_leg_darts: number | null
          checkouts: number | null
          darts: number | null
          darts_at_double: number | null
          first9_darts: number | null
          first9_points: number | null
          highest_checkout: number | null
          player_id: string | null
          points: number | null
          t100: number | null
          t140: number | null
          t180: number | null
          t26: number | null
          t41: number | null
          tournament_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "matches_tournament_id_fkey"
            columns: ["tournament_id"]
            isOneToOne: false
            referencedRelation: "tournaments"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      abandon_match: { Args: { p_match: string }; Returns: undefined }
      apply_match_result: {
        Args: {
          p_legs_p1: number
          p_legs_p2: number
          p_match: string
          p_slots: Json
          p_winner: string
        }
        Returns: undefined
      }
      confirm_match: {
        Args: { p_match: string; p_slots: Json }
        Returns: string
      }
      create_tournament: { Args: { p: Json }; Returns: string }
      delete_tournament: {
        Args: { p_elo: Json; p_tournament: string }
        Returns: undefined
      }
      is_organizer: { Args: never; Returns: boolean }
      record_visit: {
        Args: {
          p_bust: boolean
          p_darts: number
          p_darts_at_double: number
          p_is_checkout: boolean
          p_leg_no: number
          p_match: string
          p_player: number
          p_score: number
          p_seq: number
          p_starter: number
        }
        Returns: undefined
      }
      approve_player_link: { Args: { p_user: string }; Returns: undefined }
      request_player_link: { Args: { p_player: string }; Returns: undefined }
      set_player_photo: {
        Args: { p_path: string | null; p_player: string }
        Returns: undefined
      }
      unlink_player: { Args: { p_player: string }; Returns: undefined }
      update_my_player: {
        Args: { p_beer_public: boolean; p_nickname: string }
        Returns: undefined
      }
      remove_beer: {
        Args: { p_player: string; p_tournament: string }
        Returns: undefined
      }
      event_entrants: {
        Args: { p_event: string }
        Returns: { created_at: string; player_id: string; plus_one: boolean }[]
      }
      register_me: {
        Args: { p_event: string; p_payment: string; p_plus_one: boolean }
        Returns: undefined
      }
      unregister_me: { Args: { p_event: string }; Returns: undefined }
      save_push_subscription: {
        Args: { p_auth: string; p_endpoint: string; p_p256dh: string }
        Returns: undefined
      }
      forget_push_subscription: { Args: { p_endpoint: string }; Returns: undefined }
      list_organizers: {
        Args: never
        Returns: { email: string; is_me: boolean; logged_in: boolean }[]
      }
      add_organizer: { Args: { p_email: string }; Returns: undefined }
      remove_organizer: { Args: { p_email: string }; Returns: undefined }
      create_player_invite: { Args: { p_player: string }; Returns: string }
      player_invite: { Args: { p_code: string }; Returns: { name: string; player_id: string }[] }
      redeem_player_invite: { Args: { p_code: string }; Returns: string }
      request_to_join: {
        Args: { p_name: string; p_nickname: string | null; p_phone: string | null; p_photo: string | null }
        Returns: undefined
      }
      cancel_join_request: { Args: never; Returns: undefined }
      set_my_phone: { Args: { p_phone: string }; Returns: undefined }
      set_player_phone: { Args: { p_player: string; p_phone: string }; Returns: undefined }
      approve_join_request: { Args: { p_user: string; p_name: string | null }; Returns: string }
      link_join_request: { Args: { p_user: string; p_player: string }; Returns: undefined }
      reject_join_request: { Args: { p_user: string }; Returns: undefined }
      claim_push: {
        Args: { p_kind: string; p_players: string[]; p_ref: string }
        Returns: { auth: string; endpoint: string; p256dh: string; player_id: string }[]
      }
      claim_event_reminders: {
        Args: { p_from: string; p_to: string; p_token: string }
        Returns: { auth: string; endpoint: string; event_id: string; p256dh: string; player_id: string }[]
      }
      redraw_groups: {
        Args: { p: Json; p_tournament: string }
        Returns: undefined
      }
      save_results: {
        Args: {
          p_elo: Json
          p_finish: boolean
          p_results: Json
          p_tournament: string
        }
        Returns: undefined
      }
      start_knockout: {
        Args: { p: Json; p_tournament: string }
        Returns: undefined
      }
      start_match: {
        Args: { p_board: number; p_first: number; p_match: string }
        Returns: undefined
      }
      undo_visit: {
        Args: { p_leg_no: number; p_match: string; p_seq: number }
        Returns: undefined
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
