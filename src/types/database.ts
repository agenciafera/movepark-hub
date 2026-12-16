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
    PostgrestVersion: "14.5"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      account_merge_log: {
        Row: {
          counts: NonNullable<Json>
          created_at: string
          id: string
          loser_id: string
          survivor_id: string
        }
        ComputedFields: never
        Insert: {
          counts?: NonNullable<Json>
          created_at?: string
          id?: string
          loser_id: string
          survivor_id: string
        }
        Update: {
          counts?: NonNullable<Json>
          created_at?: string
          id?: string
          loser_id?: string
          survivor_id?: string
        }
        Relationships: []
      }
      add_on_service: {
        Row: {
          base_price: number
          code: string
          company_id: string
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_price: number
          code: string
          company_id: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          base_price?: number
          code?: string
          company_id?: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "add_on_service_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "add_on_service_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
        ]
      }
      address: {
        Row: {
          city: string
          complement: string | null
          country: string
          created_at: string
          district: string | null
          id: string
          is_default: boolean
          label: string | null
          number: string | null
          postal_code: string | null
          profile_id: string
          state: string | null
          street: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          city: string
          complement?: string | null
          country?: string
          created_at?: string
          district?: string | null
          id?: string
          is_default?: boolean
          label?: string | null
          number?: string | null
          postal_code?: string | null
          profile_id: string
          state?: string | null
          street: string
          updated_at?: string
        }
        Update: {
          city?: string
          complement?: string | null
          country?: string
          created_at?: string
          district?: string | null
          id?: string
          is_default?: boolean
          label?: string | null
          number?: string | null
          postal_code?: string | null
          profile_id?: string
          state?: string | null
          street?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "address_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      amenity: {
        Row: {
          category: string
          code: string
          description: string | null
          icon: string | null
          name: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          category: string
          code: string
          description?: string | null
          icon?: string | null
          name: string
          sort_order?: number
        }
        Update: {
          category?: string
          code?: string
          description?: string | null
          icon?: string | null
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      api_key: {
        Row: {
          company_id: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          environment: string
          expires_at: string | null
          id: string
          key_hash: string
          key_prefix: string
          last_used_at: string | null
          name: string
          revoked_at: string | null
          scopes: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          environment: string
          expires_at?: string | null
          id?: string
          key_hash: string
          key_prefix: string
          last_used_at?: string | null
          name: string
          revoked_at?: string | null
          scopes?: string[]
          updated_at?: string
        }
        Update: {
          company_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          environment?: string
          expires_at?: string | null
          id?: string
          key_hash?: string
          key_prefix?: string
          last_used_at?: string | null
          name?: string
          revoked_at?: string | null
          scopes?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_key_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "api_key_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "api_key_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      api_request_log: {
        Row: {
          acting_user_id: string | null
          api_key_id: string | null
          company_id: string | null
          created_at: string
          id: string
          ip: string | null
          latency_ms: number | null
          method: string | null
          path: string | null
          request_id: string | null
          scope: string | null
          status: number | null
          surface: string
        }
        ComputedFields: never
        Insert: {
          acting_user_id?: string | null
          api_key_id?: string | null
          company_id?: string | null
          created_at?: string
          id?: string
          ip?: string | null
          latency_ms?: number | null
          method?: string | null
          path?: string | null
          request_id?: string | null
          scope?: string | null
          status?: number | null
          surface: string
        }
        Update: {
          acting_user_id?: string | null
          api_key_id?: string | null
          company_id?: string | null
          created_at?: string
          id?: string
          ip?: string | null
          latency_ms?: number | null
          method?: string | null
          path?: string | null
          request_id?: string | null
          scope?: string | null
          status?: number | null
          surface?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_request_log_api_key_id_fkey"
            columns: ["api_key_id"]
            isOneToOne: false
            referencedRelation: "api_key"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "api_request_log_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "api_request_log_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
        ]
      }
      api_scope: {
        Row: {
          assignable_to_api_key: boolean
          description: string
          is_platform_scope: boolean
          module: string
          scope: string
        }
        ComputedFields: never
        Insert: {
          assignable_to_api_key?: boolean
          description: string
          is_platform_scope?: boolean
          module: string
          scope: string
        }
        Update: {
          assignable_to_api_key?: boolean
          description?: string
          is_platform_scope?: boolean
          module?: string
          scope?: string
        }
        Relationships: []
      }
      app_setting: {
        Row: {
          is_public: boolean
          key: string
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          is_public?: boolean
          key: string
          updated_at?: string
          value?: string
        }
        Update: {
          is_public?: boolean
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      blog_author: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          deleted_at: string | null
          id: string
          legacy_wp_id: number | null
          name: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          legacy_wp_id?: number | null
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          legacy_wp_id?: number | null
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      blog_category: {
        Row: {
          created_at: string
          deleted_at: string | null
          description: string | null
          id: string
          name: string
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          name: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          name?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      blog_post: {
        Row: {
          ai_summary: string | null
          author_id: string | null
          author_name: string | null
          body_md: string
          category_id: string | null
          cover_image_url: string | null
          created_at: string
          deleted_at: string | null
          destination_id: string | null
          excerpt: string | null
          id: string
          is_published: boolean
          legacy_url: string | null
          legacy_wp_id: number | null
          meta_description: string | null
          meta_title: string | null
          published_at: string
          slug: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_summary?: string | null
          author_id?: string | null
          author_name?: string | null
          body_md: string
          category_id?: string | null
          cover_image_url?: string | null
          created_at?: string
          deleted_at?: string | null
          destination_id?: string | null
          excerpt?: string | null
          id?: string
          is_published?: boolean
          legacy_url?: string | null
          legacy_wp_id?: number | null
          meta_description?: string | null
          meta_title?: string | null
          published_at?: string
          slug: string
          title: string
          updated_at?: string
        }
        Update: {
          ai_summary?: string | null
          author_id?: string | null
          author_name?: string | null
          body_md?: string
          category_id?: string | null
          cover_image_url?: string | null
          created_at?: string
          deleted_at?: string | null
          destination_id?: string | null
          excerpt?: string | null
          id?: string
          is_published?: boolean
          legacy_url?: string | null
          legacy_wp_id?: number | null
          meta_description?: string | null
          meta_title?: string | null
          published_at?: string
          slug?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_post_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "blog_author"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_post_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "blog_category"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_post_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "destination"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_post_i18n: {
        Row: {
          blog_post_id: string
          body_md: string | null
          created_at: string
          excerpt: string | null
          is_published: boolean
          locale: Database["public"]["Enums"]["content_locale"]
          meta_description: string | null
          meta_title: string | null
          slug: string | null
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          blog_post_id: string
          body_md?: string | null
          created_at?: string
          excerpt?: string | null
          is_published?: boolean
          locale: Database["public"]["Enums"]["content_locale"]
          meta_description?: string | null
          meta_title?: string | null
          slug?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          blog_post_id?: string
          body_md?: string | null
          created_at?: string
          excerpt?: string | null
          is_published?: boolean
          locale?: Database["public"]["Enums"]["content_locale"]
          meta_description?: string | null
          meta_title?: string | null
          slug?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_post_i18n_blog_post_id_fkey"
            columns: ["blog_post_id"]
            isOneToOne: false
            referencedRelation: "blog_post"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_post_redirect: {
        Row: {
          created_at: string
          destination_id: string | null
          http_status: number
          id: string
          new_slug: string
          old_slug: string
          reason: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          destination_id?: string | null
          http_status?: number
          id?: string
          new_slug: string
          old_slug: string
          reason: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          destination_id?: string | null
          http_status?: number
          id?: string
          new_slug?: string
          old_slug?: string
          reason?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_post_redirect_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "destination"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_post_tag: {
        Row: {
          created_at: string
          post_id: string
          tag_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          tag_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_post_tag_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "blog_post"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_post_tag_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "blog_tag"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_tag: {
        Row: {
          created_at: string
          deleted_at: string | null
          id: string
          name: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          id?: string
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          id?: string
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      booking: {
        Row: {
          attribution: Json | null
          cancellation_email_sent_at: string | null
          check_in_at: string
          check_out_at: string
          checked_in_at: string | null
          checked_out_at: string | null
          code: string
          commission_anticipation_payer: string | null
          commission_channel: string | null
          commission_chargeback_bearer: string | null
          commission_fee_payer: string | null
          commission_installments_interest_free: number | null
          commission_installments_max: number | null
          commission_locked: boolean
          commission_rule_id: string | null
          commission_take_rate_bps: number | null
          confirmation_email_sent_at: string | null
          created_at: string
          created_via_api_key_id: string | null
          currency: string
          customer_email: string | null
          customer_first_name: string | null
          customer_last_name: string | null
          customer_name: string | null
          customer_phone: string | null
          customer_tax_id: string | null
          deleted_at: string | null
          expires_at: string | null
          external_id: string | null
          fare_benefits: Json | null
          fare_cancel_until: string | null
          fare_price_cents: number
          fare_tier: Database["public"]["Enums"]["fare_tier"]
          flight_number: string | null
          ga_client_id: string | null
          ga_purchase_sent_at: string | null
          ga_session_id: string | null
          has_pcd: boolean
          id: string
          idempotency_key: string | null
          location_id: string
          notes: string | null
          origin: string | null
          passenger_count: number | null
          passenger_first_name: string | null
          passenger_last_name: string | null
          passenger_phone: string | null
          price_breakdown: Json | null
          price_by_days: Json | null
          profile_id: string | null
          review_request_sent_at: string | null
          status: Database["public"]["Enums"]["booking_status"]
          total_amount: number
          updated_at: string
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
          vehicle_id: string | null
          voucher_url: string | null
          wl_external_version: number
          marketing_upsert_lead_for_booking: undefined | null
        }
        ComputedFields: "marketing_upsert_lead_for_booking"
        Insert: {
          attribution?: Json | null
          cancellation_email_sent_at?: string | null
          check_in_at: string
          check_out_at: string
          checked_in_at?: string | null
          checked_out_at?: string | null
          code: string
          commission_anticipation_payer?: string | null
          commission_channel?: string | null
          commission_chargeback_bearer?: string | null
          commission_fee_payer?: string | null
          commission_installments_interest_free?: number | null
          commission_installments_max?: number | null
          commission_locked?: boolean
          commission_rule_id?: string | null
          commission_take_rate_bps?: number | null
          confirmation_email_sent_at?: string | null
          created_at?: string
          created_via_api_key_id?: string | null
          currency?: string
          customer_email?: string | null
          customer_first_name?: string | null
          customer_last_name?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          customer_tax_id?: string | null
          deleted_at?: string | null
          expires_at?: string | null
          external_id?: string | null
          fare_benefits?: Json | null
          fare_cancel_until?: string | null
          fare_price_cents?: number
          fare_tier?: Database["public"]["Enums"]["fare_tier"]
          flight_number?: string | null
          ga_client_id?: string | null
          ga_purchase_sent_at?: string | null
          ga_session_id?: string | null
          has_pcd?: boolean
          id?: string
          idempotency_key?: string | null
          location_id: string
          notes?: string | null
          origin?: string | null
          passenger_count?: number | null
          passenger_first_name?: string | null
          passenger_last_name?: string | null
          passenger_phone?: string | null
          price_breakdown?: Json | null
          price_by_days?: Json | null
          profile_id?: string | null
          review_request_sent_at?: string | null
          status?: Database["public"]["Enums"]["booking_status"]
          total_amount?: number
          updated_at?: string
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          vehicle_id?: string | null
          voucher_url?: string | null
          wl_external_version?: number
        }
        Update: {
          attribution?: Json | null
          cancellation_email_sent_at?: string | null
          check_in_at?: string
          check_out_at?: string
          checked_in_at?: string | null
          checked_out_at?: string | null
          code?: string
          commission_anticipation_payer?: string | null
          commission_channel?: string | null
          commission_chargeback_bearer?: string | null
          commission_fee_payer?: string | null
          commission_installments_interest_free?: number | null
          commission_installments_max?: number | null
          commission_locked?: boolean
          commission_rule_id?: string | null
          commission_take_rate_bps?: number | null
          confirmation_email_sent_at?: string | null
          created_at?: string
          created_via_api_key_id?: string | null
          currency?: string
          customer_email?: string | null
          customer_first_name?: string | null
          customer_last_name?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          customer_tax_id?: string | null
          deleted_at?: string | null
          expires_at?: string | null
          external_id?: string | null
          fare_benefits?: Json | null
          fare_cancel_until?: string | null
          fare_price_cents?: number
          fare_tier?: Database["public"]["Enums"]["fare_tier"]
          flight_number?: string | null
          ga_client_id?: string | null
          ga_purchase_sent_at?: string | null
          ga_session_id?: string | null
          has_pcd?: boolean
          id?: string
          idempotency_key?: string | null
          location_id?: string
          notes?: string | null
          origin?: string | null
          passenger_count?: number | null
          passenger_first_name?: string | null
          passenger_last_name?: string | null
          passenger_phone?: string | null
          price_breakdown?: Json | null
          price_by_days?: Json | null
          profile_id?: string | null
          review_request_sent_at?: string | null
          status?: Database["public"]["Enums"]["booking_status"]
          total_amount?: number
          updated_at?: string
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          vehicle_id?: string | null
          voucher_url?: string | null
          wl_external_version?: number
        }
        Relationships: [
          {
            foreignKeyName: "booking_commission_rule_id_fkey"
            columns: ["commission_rule_id"]
            isOneToOne: false
            referencedRelation: "commission_rule"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_created_via_api_key_id_fkey"
            columns: ["created_via_api_key_id"]
            isOneToOne: false
            referencedRelation: "api_key"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_point_proximity"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "booking_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_proximity"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "booking_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicle"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_commission_override: {
        Row: {
          booking_id: string
          changed_by: string | null
          created_at: string
          from_package: Json | null
          id: string
          reason: string
          to_package: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          changed_by?: string | null
          created_at?: string
          from_package?: Json | null
          id?: string
          reason: string
          to_package: NonNullable<Json>
        }
        Update: {
          booking_id?: string
          changed_by?: string | null
          created_at?: string
          from_package?: Json | null
          id?: string
          reason?: string
          to_package?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "booking_commission_override_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "booking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_commission_override_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "marketing_booking_fact"
            referencedColumns: ["booking_id"]
          },
        ]
      }
      booking_coupon: {
        Row: {
          booking_id: string
          coupon_id: string
          created_at: string
          discount_applied: number
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          coupon_id: string
          created_at?: string
          discount_applied: number
        }
        Update: {
          booking_id?: string
          coupon_id?: string
          created_at?: string
          discount_applied?: number
        }
        Relationships: [
          {
            foreignKeyName: "booking_coupon_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "booking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_coupon_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "marketing_booking_fact"
            referencedColumns: ["booking_id"]
          },
          {
            foreignKeyName: "booking_coupon_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupon"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_discount: {
        Row: {
          booking_id: string
          created_at: string
          discount_applied: number
          discount_rule_id: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          created_at?: string
          discount_applied: number
          discount_rule_id: string
        }
        Update: {
          booking_id?: string
          created_at?: string
          discount_applied?: number
          discount_rule_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_discount_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "booking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_discount_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "marketing_booking_fact"
            referencedColumns: ["booking_id"]
          },
          {
            foreignKeyName: "booking_discount_discount_rule_id_fkey"
            columns: ["discount_rule_id"]
            isOneToOne: false
            referencedRelation: "discount_rule"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_fare_extension: {
        Row: {
          actor: string
          actual_check_out_at: string | null
          added_days: number
          booking_id: string
          created_at: string
          flight_number: string | null
          id: string
          kind: string
          new_check_out_at: string
          old_check_out_at: string
          overage_cents: number
          overage_charged_cents: number | null
          overage_daily_cents: number
          overage_note: string | null
          overage_recorded_at: string | null
          overage_recorded_by: string | null
          partner_credit_cents: number | null
          reason: string | null
          requested_check_out_at: string | null
          settlement_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor?: string
          actual_check_out_at?: string | null
          added_days?: number
          booking_id: string
          created_at?: string
          flight_number?: string | null
          id?: string
          kind?: string
          new_check_out_at: string
          old_check_out_at: string
          overage_cents?: number
          overage_charged_cents?: number | null
          overage_daily_cents?: number
          overage_note?: string | null
          overage_recorded_at?: string | null
          overage_recorded_by?: string | null
          partner_credit_cents?: number | null
          reason?: string | null
          requested_check_out_at?: string | null
          settlement_id?: string | null
        }
        Update: {
          actor?: string
          actual_check_out_at?: string | null
          added_days?: number
          booking_id?: string
          created_at?: string
          flight_number?: string | null
          id?: string
          kind?: string
          new_check_out_at?: string
          old_check_out_at?: string
          overage_cents?: number
          overage_charged_cents?: number | null
          overage_daily_cents?: number
          overage_note?: string | null
          overage_recorded_at?: string | null
          overage_recorded_by?: string | null
          partner_credit_cents?: number | null
          reason?: string | null
          requested_check_out_at?: string | null
          settlement_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "booking_fare_extension_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "booking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_fare_extension_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "marketing_booking_fact"
            referencedColumns: ["booking_id"]
          },
          {
            foreignKeyName: "booking_fare_extension_overage_recorded_by_fkey"
            columns: ["overage_recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_fare_extension_settlement_id_fkey"
            columns: ["settlement_id"]
            isOneToOne: false
            referencedRelation: "payout_debt_settlement"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_item: {
        Row: {
          add_on_service_id: string | null
          booking_id: string
          created_at: string
          id: string
          item_type: Database["public"]["Enums"]["booking_item_type"]
          parking_type_id: string | null
          quantity: number
          subtotal: number
          unit_price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          add_on_service_id?: string | null
          booking_id: string
          created_at?: string
          id?: string
          item_type: Database["public"]["Enums"]["booking_item_type"]
          parking_type_id?: string | null
          quantity?: number
          subtotal: number
          unit_price: number
          updated_at?: string
        }
        Update: {
          add_on_service_id?: string | null
          booking_id?: string
          created_at?: string
          id?: string
          item_type?: Database["public"]["Enums"]["booking_item_type"]
          parking_type_id?: string | null
          quantity?: number
          subtotal?: number
          unit_price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_item_add_on_service_id_fkey"
            columns: ["add_on_service_id"]
            isOneToOne: false
            referencedRelation: "add_on_service"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_item_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "booking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_item_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "marketing_booking_fact"
            referencedColumns: ["booking_id"]
          },
          {
            foreignKeyName: "booking_item_parking_type_id_fkey"
            columns: ["parking_type_id"]
            isOneToOne: false
            referencedRelation: "parking_type"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_modification: {
        Row: {
          actor_id: string | null
          actor_role: string
          amount_delta_cents: number | null
          booking_id: string
          changes: Json | null
          created_at: string
          id: string
          reason: string | null
          type: Database["public"]["Enums"]["booking_modification_type"]
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          actor_role?: string
          amount_delta_cents?: number | null
          booking_id: string
          changes?: Json | null
          created_at?: string
          id?: string
          reason?: string | null
          type: Database["public"]["Enums"]["booking_modification_type"]
        }
        Update: {
          actor_id?: string | null
          actor_role?: string
          amount_delta_cents?: number | null
          booking_id?: string
          changes?: Json | null
          created_at?: string
          id?: string
          reason?: string | null
          type?: Database["public"]["Enums"]["booking_modification_type"]
        }
        Relationships: [
          {
            foreignKeyName: "booking_modification_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "booking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_modification_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "marketing_booking_fact"
            referencedColumns: ["booking_id"]
          },
        ]
      }
      booking_recovery_export: {
        Row: {
          company_id: string
          created_at: string
          exported_by: string
          id: string
          row_count: number
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          exported_by: string
          id?: string
          row_count: number
        }
        Update: {
          company_id?: string
          created_at?: string
          exported_by?: string
          id?: string
          row_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "booking_recovery_export_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_recovery_export_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
        ]
      }
      business_prospect: {
        Row: {
          aeroporto: string
          candidato_contato_direto_decisor: boolean | null
          cnpj: string
          converted_at: string | null
          converted_company_id: string | null
          created_at: string
          created_by: string | null
          data_abertura: string | null
          destination_id: string | null
          email: string | null
          endereco: string | null
          endereco_cnpj_bate: boolean | null
          endereco_no_cnpj: string | null
          fontes: string | null
          id: string
          ja_mapeado_antes: boolean | null
          linkedin_socio: string | null
          mensagem_sugerida: string | null
          nome_fantasia: string
          nota_google: string | null
          observacoes: string | null
          outras_empresas_socio: string | null
          prospect_location_id: string | null
          razao_social: string | null
          responsible_id: string | null
          site: string | null
          situacao_cadastral: string | null
          socio_admin: string | null
          status: Database["public"]["Enums"]["prospect_status"]
          status_changed_at: string
          tel_cnpj: string | null
          tel_cnpj_difere_do_site: boolean | null
          updated_at: string
          whatsapp_comercial: string | null
        }
        ComputedFields: never
        Insert: {
          aeroporto: string
          candidato_contato_direto_decisor?: boolean | null
          cnpj: string
          converted_at?: string | null
          converted_company_id?: string | null
          created_at?: string
          created_by?: string | null
          data_abertura?: string | null
          destination_id?: string | null
          email?: string | null
          endereco?: string | null
          endereco_cnpj_bate?: boolean | null
          endereco_no_cnpj?: string | null
          fontes?: string | null
          id?: string
          ja_mapeado_antes?: boolean | null
          linkedin_socio?: string | null
          mensagem_sugerida?: string | null
          nome_fantasia: string
          nota_google?: string | null
          observacoes?: string | null
          outras_empresas_socio?: string | null
          prospect_location_id?: string | null
          razao_social?: string | null
          responsible_id?: string | null
          site?: string | null
          situacao_cadastral?: string | null
          socio_admin?: string | null
          status?: Database["public"]["Enums"]["prospect_status"]
          status_changed_at?: string
          tel_cnpj?: string | null
          tel_cnpj_difere_do_site?: boolean | null
          updated_at?: string
          whatsapp_comercial?: string | null
        }
        Update: {
          aeroporto?: string
          candidato_contato_direto_decisor?: boolean | null
          cnpj?: string
          converted_at?: string | null
          converted_company_id?: string | null
          created_at?: string
          created_by?: string | null
          data_abertura?: string | null
          destination_id?: string | null
          email?: string | null
          endereco?: string | null
          endereco_cnpj_bate?: boolean | null
          endereco_no_cnpj?: string | null
          fontes?: string | null
          id?: string
          ja_mapeado_antes?: boolean | null
          linkedin_socio?: string | null
          mensagem_sugerida?: string | null
          nome_fantasia?: string
          nota_google?: string | null
          observacoes?: string | null
          outras_empresas_socio?: string | null
          prospect_location_id?: string | null
          razao_social?: string | null
          responsible_id?: string | null
          site?: string | null
          situacao_cadastral?: string | null
          socio_admin?: string | null
          status?: Database["public"]["Enums"]["prospect_status"]
          status_changed_at?: string
          tel_cnpj?: string | null
          tel_cnpj_difere_do_site?: boolean | null
          updated_at?: string
          whatsapp_comercial?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_prospect_converted_company_id_fkey"
            columns: ["converted_company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_prospect_converted_company_id_fkey"
            columns: ["converted_company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "business_prospect_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "destination"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_prospect_prospect_location_id_fkey"
            columns: ["prospect_location_id"]
            isOneToOne: false
            referencedRelation: "prospect_location"
            referencedColumns: ["id"]
          },
        ]
      }
      business_prospect_contact: {
        Row: {
          channel: string
          contact_day: string
          created_at: string
          id: string
          prospect_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel: string
          contact_day?: string
          created_at?: string
          id?: string
          prospect_id: string
          user_id: string
        }
        Update: {
          channel?: string
          contact_day?: string
          created_at?: string
          id?: string
          prospect_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_prospect_contact_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "business_prospect"
            referencedColumns: ["id"]
          },
        ]
      }
      business_prospect_note: {
        Row: {
          author_id: string
          content: string
          created_at: string
          id: string
          prospect_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          content: string
          created_at?: string
          id?: string
          prospect_id: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          content?: string
          created_at?: string
          id?: string
          prospect_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_prospect_note_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "business_prospect"
            referencedColumns: ["id"]
          },
        ]
      }
      business_prospect_reminder: {
        Row: {
          content: string
          created_at: string
          created_by: string | null
          done_at: string | null
          done_by: string | null
          due_at: string
          id: string
          prospect_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          created_by?: string | null
          done_at?: string | null
          done_by?: string | null
          due_at: string
          id?: string
          prospect_id: string
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string | null
          done_at?: string | null
          done_by?: string | null
          due_at?: string
          id?: string
          prospect_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_prospect_reminder_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "business_prospect"
            referencedColumns: ["id"]
          },
        ]
      }
      checkout_handoff: {
        Row: {
          access_token: string | null
          booking_id: string
          consumed_at: string | null
          created_at: string
          expires_at: string
          id: string
          profile_id: string
          refresh_token: string | null
          token_hash: string
          token_prefix: string
        }
        ComputedFields: never
        Insert: {
          access_token?: string | null
          booking_id: string
          consumed_at?: string | null
          created_at?: string
          expires_at: string
          id?: string
          profile_id: string
          refresh_token?: string | null
          token_hash: string
          token_prefix: string
        }
        Update: {
          access_token?: string | null
          booking_id?: string
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          profile_id?: string
          refresh_token?: string | null
          token_hash?: string
          token_prefix?: string
        }
        Relationships: [
          {
            foreignKeyName: "checkout_handoff_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "booking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checkout_handoff_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "marketing_booking_fact"
            referencedColumns: ["booking_id"]
          },
          {
            foreignKeyName: "checkout_handoff_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      commission_rule: {
        Row: {
          anticipation_fee_payer: string | null
          attribution_window_days: number | null
          chargeback_bearer: string
          company_id: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          gateway_fee_payer: string
          hides_site_navigation: boolean
          id: string
          installments_interest_free: number | null
          installments_max: number | null
          is_active: boolean
          match_white_label: boolean
          name: string
          priority: number
          referrer_domains: string[]
          take_rate_bps: number
          updated_at: string
          utm_sources: string[]
          valid_from: string | null
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          anticipation_fee_payer?: string | null
          attribution_window_days?: number | null
          chargeback_bearer: string
          company_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          gateway_fee_payer: string
          hides_site_navigation?: boolean
          id?: string
          installments_interest_free?: number | null
          installments_max?: number | null
          is_active?: boolean
          match_white_label?: boolean
          name: string
          priority?: number
          referrer_domains?: string[]
          take_rate_bps: number
          updated_at?: string
          utm_sources?: string[]
          valid_from?: string | null
          valid_until?: string | null
        }
        Update: {
          anticipation_fee_payer?: string | null
          attribution_window_days?: number | null
          chargeback_bearer?: string
          company_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          gateway_fee_payer?: string
          hides_site_navigation?: boolean
          id?: string
          installments_interest_free?: number | null
          installments_max?: number | null
          is_active?: boolean
          match_white_label?: boolean
          name?: string
          priority?: number
          referrer_domains?: string[]
          take_rate_bps?: number
          updated_at?: string
          utm_sources?: string[]
          valid_from?: string | null
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "commission_rule_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commission_rule_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
        ]
      }
      company: {
        Row: {
          anticipation_fee_payer: string | null
          contract_accepted_at: string | null
          contract_accepted_by: string | null
          contract_accepted_ip: unknown
          contract_sha256: string | null
          contract_version: string | null
          created_at: string
          deleted_at: string | null
          gateway_split_enabled: boolean
          hub_relationship: string
          id: string
          installments_interest_free: number | null
          installments_max: number | null
          legal_name: string | null
          logo_dark_url: string | null
          logo_url: string | null
          monthly_revenue_goal_cents: number | null
          name: string
          onboarding_status: Database["public"]["Enums"]["onboarding_status"]
          payout_auto_day: number | null
          payout_auto_enabled: boolean | null
          payout_release_days: number | null
          slug: string
          status: Database["public"]["Enums"]["entity_status"]
          take_rate_bps: number
          tax_id: string | null
          updated_at: string
          wl_domain: string | null
          wl_public_domain: string | null
          wl_sync_enabled: boolean
          wl_tenant_key: string | null
          wps_webhook_enabled: boolean
          wps_webhook_secret: string | null
          wps_webhook_url: string | null
        }
        ComputedFields: never
        Insert: {
          anticipation_fee_payer?: string | null
          contract_accepted_at?: string | null
          contract_accepted_by?: string | null
          contract_accepted_ip?: unknown
          contract_sha256?: string | null
          contract_version?: string | null
          created_at?: string
          deleted_at?: string | null
          gateway_split_enabled?: boolean
          hub_relationship?: string
          id?: string
          installments_interest_free?: number | null
          installments_max?: number | null
          legal_name?: string | null
          logo_dark_url?: string | null
          logo_url?: string | null
          monthly_revenue_goal_cents?: number | null
          name: string
          onboarding_status?: Database["public"]["Enums"]["onboarding_status"]
          payout_auto_day?: number | null
          payout_auto_enabled?: boolean | null
          payout_release_days?: number | null
          slug: string
          status?: Database["public"]["Enums"]["entity_status"]
          take_rate_bps?: number
          tax_id?: string | null
          updated_at?: string
          wl_domain?: string | null
          wl_public_domain?: string | null
          wl_sync_enabled?: boolean
          wl_tenant_key?: string | null
          wps_webhook_enabled?: boolean
          wps_webhook_secret?: string | null
          wps_webhook_url?: string | null
        }
        Update: {
          anticipation_fee_payer?: string | null
          contract_accepted_at?: string | null
          contract_accepted_by?: string | null
          contract_accepted_ip?: unknown
          contract_sha256?: string | null
          contract_version?: string | null
          created_at?: string
          deleted_at?: string | null
          gateway_split_enabled?: boolean
          hub_relationship?: string
          id?: string
          installments_interest_free?: number | null
          installments_max?: number | null
          legal_name?: string | null
          logo_dark_url?: string | null
          logo_url?: string | null
          monthly_revenue_goal_cents?: number | null
          name?: string
          onboarding_status?: Database["public"]["Enums"]["onboarding_status"]
          payout_auto_day?: number | null
          payout_auto_enabled?: boolean | null
          payout_release_days?: number | null
          slug?: string
          status?: Database["public"]["Enums"]["entity_status"]
          take_rate_bps?: number
          tax_id?: string | null
          updated_at?: string
          wl_domain?: string | null
          wl_public_domain?: string | null
          wl_sync_enabled?: boolean
          wl_tenant_key?: string | null
          wps_webhook_enabled?: boolean
          wps_webhook_secret?: string | null
          wps_webhook_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_contract_accepted_by_fkey"
            columns: ["contract_accepted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      company_access_link: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          email: string
          id: string
          last_used_at: string | null
          profile_id: string
          revoked_at: string | null
          token_hash: string
          token_prefix: string
          token_secret: string | null
          use_count: number
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          email: string
          id?: string
          last_used_at?: string | null
          profile_id: string
          revoked_at?: string | null
          token_hash: string
          token_prefix: string
          token_secret?: string | null
          use_count?: number
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          email?: string
          id?: string
          last_used_at?: string | null
          profile_id?: string
          revoked_at?: string | null
          token_hash?: string
          token_prefix?: string
          token_secret?: string | null
          use_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "company_access_link_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_access_link_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "company_access_link_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_access_link_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      company_onboarding: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          city: string | null
          company_id: string
          contact_email: string
          contact_name: string
          contact_phone: string
          contact_role: string | null
          created_at: string
          current_step: number
          estimated_spots: number | null
          go2park_interest: boolean
          go2park_interest_at: string | null
          internal_note: string | null
          message: string | null
          prospect_location_id: string | null
          referrer: string | null
          rejected_at: string | null
          rejection_reason: string | null
          setup_submitted_at: string | null
          state: string | null
          submitted_at: string
          updated_at: string
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
          went_live_at: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          city?: string | null
          company_id: string
          contact_email: string
          contact_name: string
          contact_phone: string
          contact_role?: string | null
          created_at?: string
          current_step?: number
          estimated_spots?: number | null
          go2park_interest?: boolean
          go2park_interest_at?: string | null
          internal_note?: string | null
          message?: string | null
          prospect_location_id?: string | null
          referrer?: string | null
          rejected_at?: string | null
          rejection_reason?: string | null
          setup_submitted_at?: string | null
          state?: string | null
          submitted_at?: string
          updated_at?: string
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          went_live_at?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          city?: string | null
          company_id?: string
          contact_email?: string
          contact_name?: string
          contact_phone?: string
          contact_role?: string | null
          created_at?: string
          current_step?: number
          estimated_spots?: number | null
          go2park_interest?: boolean
          go2park_interest_at?: string | null
          internal_note?: string | null
          message?: string | null
          prospect_location_id?: string | null
          referrer?: string | null
          rejected_at?: string | null
          rejection_reason?: string | null
          setup_submitted_at?: string | null
          state?: string | null
          submitted_at?: string
          updated_at?: string
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          went_live_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_onboarding_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_onboarding_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "company_onboarding_prospect_location_id_fkey"
            columns: ["prospect_location_id"]
            isOneToOne: false
            referencedRelation: "prospect_location"
            referencedColumns: ["id"]
          },
        ]
      }
      company_parking_type: {
        Row: {
          base_price: number
          company_id: string
          created_at: string
          default_capacity: number
          id: string
          is_active: boolean
          parking_type_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_price: number
          company_id: string
          created_at?: string
          default_capacity: number
          id?: string
          is_active?: boolean
          parking_type_id: string
          updated_at?: string
        }
        Update: {
          base_price?: number
          company_id?: string
          created_at?: string
          default_capacity?: number
          id?: string
          is_active?: boolean
          parking_type_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_parking_type_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_parking_type_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "company_parking_type_parking_type_id_fkey"
            columns: ["parking_type_id"]
            isOneToOne: false
            referencedRelation: "parking_type"
            referencedColumns: ["id"]
          },
        ]
      }
      company_payout_account: {
        Row: {
          account_check_digit: string | null
          account_number: string | null
          account_type: string | null
          bank_code: string | null
          branch_check_digit: string | null
          branch_number: string | null
          company_id: string
          created_at: string
          deleted_at: string | null
          document: string | null
          document_type: string | null
          holder_document: string | null
          holder_name: string | null
          kyc_details: NonNullable<Json>
          legal_name: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_check_digit?: string | null
          account_number?: string | null
          account_type?: string | null
          bank_code?: string | null
          branch_check_digit?: string | null
          branch_number?: string | null
          company_id: string
          created_at?: string
          deleted_at?: string | null
          document?: string | null
          document_type?: string | null
          holder_document?: string | null
          holder_name?: string | null
          kyc_details?: NonNullable<Json>
          legal_name?: string | null
          updated_at?: string
        }
        Update: {
          account_check_digit?: string | null
          account_number?: string | null
          account_type?: string | null
          bank_code?: string | null
          branch_check_digit?: string | null
          branch_number?: string | null
          company_id?: string
          created_at?: string
          deleted_at?: string | null
          document?: string | null
          document_type?: string | null
          holder_document?: string | null
          holder_name?: string | null
          kyc_details?: NonNullable<Json>
          legal_name?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_payout_account_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_payout_account_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
        ]
      }
      company_role_scope: {
        Row: {
          role: Database["public"]["Enums"]["company_role"]
          scope: string
        }
        ComputedFields: never
        Insert: {
          role: Database["public"]["Enums"]["company_role"]
          scope: string
        }
        Update: {
          role?: Database["public"]["Enums"]["company_role"]
          scope?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_role_scope_scope_fkey"
            columns: ["scope"]
            isOneToOne: false
            referencedRelation: "api_scope"
            referencedColumns: ["scope"]
          },
        ]
      }
      coupon: {
        Row: {
          audience: Database["public"]["Enums"]["coupon_audience"]
          audience_inactive_days: number | null
          code: string
          company_id: string | null
          created_at: string
          description: string | null
          discount_type: Database["public"]["Enums"]["discount_type"]
          discount_value: number
          funded_by: Database["public"]["Enums"]["coupon_funding"]
          id: string
          is_active: boolean
          is_advertised: boolean
          max_discount_amount: number | null
          max_uses: number | null
          min_amount: number | null
          min_days: number | null
          per_user_limit: number | null
          sort_order: number
          terms: string | null
          times_used: number
          title: string | null
          updated_at: string
          valid_from: string | null
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          audience?: Database["public"]["Enums"]["coupon_audience"]
          audience_inactive_days?: number | null
          code: string
          company_id?: string | null
          created_at?: string
          description?: string | null
          discount_type: Database["public"]["Enums"]["discount_type"]
          discount_value: number
          funded_by?: Database["public"]["Enums"]["coupon_funding"]
          id?: string
          is_active?: boolean
          is_advertised?: boolean
          max_discount_amount?: number | null
          max_uses?: number | null
          min_amount?: number | null
          min_days?: number | null
          per_user_limit?: number | null
          sort_order?: number
          terms?: string | null
          times_used?: number
          title?: string | null
          updated_at?: string
          valid_from?: string | null
          valid_until?: string | null
        }
        Update: {
          audience?: Database["public"]["Enums"]["coupon_audience"]
          audience_inactive_days?: number | null
          code?: string
          company_id?: string | null
          created_at?: string
          description?: string | null
          discount_type?: Database["public"]["Enums"]["discount_type"]
          discount_value?: number
          funded_by?: Database["public"]["Enums"]["coupon_funding"]
          id?: string
          is_active?: boolean
          is_advertised?: boolean
          max_discount_amount?: number | null
          max_uses?: number | null
          min_amount?: number | null
          min_days?: number | null
          per_user_limit?: number | null
          sort_order?: number
          terms?: string | null
          times_used?: number
          title?: string | null
          updated_at?: string
          valid_from?: string | null
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "coupon_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coupon_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
        ]
      }
      coupon_parking_type: {
        Row: {
          company_parking_type_id: string
          coupon_id: string
        }
        ComputedFields: never
        Insert: {
          company_parking_type_id: string
          coupon_id: string
        }
        Update: {
          company_parking_type_id?: string
          coupon_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "coupon_parking_type_company_parking_type_id_fkey"
            columns: ["company_parking_type_id"]
            isOneToOne: false
            referencedRelation: "company_parking_type"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coupon_parking_type_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupon"
            referencedColumns: ["id"]
          },
        ]
      }
      coupon_wallet: {
        Row: {
          coupon_id: string
          profile_id: string
          redeemed_at: string
        }
        ComputedFields: never
        Insert: {
          coupon_id: string
          profile_id: string
          redeemed_at?: string
        }
        Update: {
          coupon_id?: string
          profile_id?: string
          redeemed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "coupon_wallet_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupon"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coupon_wallet_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      destination: {
        Row: {
          city: string
          code: string
          country: string
          created_at: string
          geog: unknown
          hero_image_url: string | null
          id: string
          intro: string | null
          is_popular: boolean
          is_published: boolean
          latitude: number
          longitude: number
          meta_description: string | null
          meta_title: string | null
          name: string
          public_slug: string | null
          seo_label: string | null
          short_name: string | null
          slug: string
          sort_order: number
          state: string | null
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          city: string
          code: string
          country?: string
          created_at?: string
          geog?: never
          hero_image_url?: string | null
          id?: string
          intro?: string | null
          is_popular?: boolean
          is_published?: boolean
          latitude: number
          longitude: number
          meta_description?: string | null
          meta_title?: string | null
          name: string
          public_slug?: string | null
          seo_label?: string | null
          short_name?: string | null
          slug: string
          sort_order?: number
          state?: string | null
          type: string
          updated_at?: string
        }
        Update: {
          city?: string
          code?: string
          country?: string
          created_at?: string
          geog?: never
          hero_image_url?: string | null
          id?: string
          intro?: string | null
          is_popular?: boolean
          is_published?: boolean
          latitude?: number
          longitude?: number
          meta_description?: string | null
          meta_title?: string | null
          name?: string
          public_slug?: string | null
          seo_label?: string | null
          short_name?: string | null
          slug?: string
          sort_order?: number
          state?: string | null
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      destination_i18n: {
        Row: {
          created_at: string
          destination_id: string
          intro: string | null
          is_published: boolean
          locale: Database["public"]["Enums"]["content_locale"]
          meta_description: string | null
          meta_title: string | null
          seo_label: string | null
          slug: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          destination_id: string
          intro?: string | null
          is_published?: boolean
          locale: Database["public"]["Enums"]["content_locale"]
          meta_description?: string | null
          meta_title?: string | null
          seo_label?: string | null
          slug?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          destination_id?: string
          intro?: string | null
          is_published?: boolean
          locale?: Database["public"]["Enums"]["content_locale"]
          meta_description?: string | null
          meta_title?: string | null
          seo_label?: string | null
          slug?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "destination_i18n_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "destination"
            referencedColumns: ["id"]
          },
        ]
      }
      destination_point: {
        Row: {
          created_at: string
          destination_id: string
          geog: unknown
          id: string
          latitude: number
          longitude: number
          name: string
          sort_order: number
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          destination_id: string
          geog?: never
          id?: string
          latitude: number
          longitude: number
          name: string
          sort_order?: number
          type?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          destination_id?: string
          geog?: never
          id?: string
          latitude?: number
          longitude?: number
          name?: string
          sort_order?: number
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "destination_point_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "destination"
            referencedColumns: ["id"]
          },
        ]
      }
      discount_rule: {
        Row: {
          advance_days: number | null
          allow_coupon_stack: boolean
          company_id: string
          created_at: string
          description: string | null
          discount_type: Database["public"]["Enums"]["discount_type"]
          discount_value: number
          id: string
          is_active: boolean
          location_id: string | null
          min_amount: number | null
          min_days: number | null
          name: string
          priority: number
          sort_order: number
          updated_at: string
          valid_from: string | null
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          advance_days?: number | null
          allow_coupon_stack?: boolean
          company_id: string
          created_at?: string
          description?: string | null
          discount_type: Database["public"]["Enums"]["discount_type"]
          discount_value: number
          id?: string
          is_active?: boolean
          location_id?: string | null
          min_amount?: number | null
          min_days?: number | null
          name: string
          priority?: number
          sort_order?: number
          updated_at?: string
          valid_from?: string | null
          valid_until?: string | null
        }
        Update: {
          advance_days?: number | null
          allow_coupon_stack?: boolean
          company_id?: string
          created_at?: string
          description?: string | null
          discount_type?: Database["public"]["Enums"]["discount_type"]
          discount_value?: number
          id?: string
          is_active?: boolean
          location_id?: string | null
          min_amount?: number | null
          min_days?: number | null
          name?: string
          priority?: number
          sort_order?: number
          updated_at?: string
          valid_from?: string | null
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "discount_rule_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discount_rule_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "discount_rule_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discount_rule_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_point_proximity"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "discount_rule_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_proximity"
            referencedColumns: ["location_id"]
          },
        ]
      }
      discount_rule_parking_type: {
        Row: {
          company_parking_type_id: string
          discount_rule_id: string
        }
        ComputedFields: never
        Insert: {
          company_parking_type_id: string
          discount_rule_id: string
        }
        Update: {
          company_parking_type_id?: string
          discount_rule_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "discount_rule_parking_type_company_parking_type_id_fkey"
            columns: ["company_parking_type_id"]
            isOneToOne: false
            referencedRelation: "company_parking_type"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discount_rule_parking_type_discount_rule_id_fkey"
            columns: ["discount_rule_id"]
            isOneToOne: false
            referencedRelation: "discount_rule"
            referencedColumns: ["id"]
          },
        ]
      }
      email_event: {
        Row: {
          bounce_subtype: string | null
          bounce_type: string | null
          created_at: string
          diagnostic: string | null
          event_type: string
          id: string
          occurred_at: string
          raw: Json | null
          recipient: string
          sender: string | null
          ses_message_id: string | null
          sns_message_id: string
          subject: string | null
        }
        ComputedFields: never
        Insert: {
          bounce_subtype?: string | null
          bounce_type?: string | null
          created_at?: string
          diagnostic?: string | null
          event_type: string
          id?: string
          occurred_at: string
          raw?: Json | null
          recipient: string
          sender?: string | null
          ses_message_id?: string | null
          sns_message_id: string
          subject?: string | null
        }
        Update: {
          bounce_subtype?: string | null
          bounce_type?: string | null
          created_at?: string
          diagnostic?: string | null
          event_type?: string
          id?: string
          occurred_at?: string
          raw?: Json | null
          recipient?: string
          sender?: string | null
          ses_message_id?: string | null
          sns_message_id?: string
          subject?: string | null
        }
        Relationships: []
      }
      external_exit_click: {
        Row: {
          check_in_at: string | null
          check_out_at: string | null
          company_id: string
          created_at: string
          days: number | null
          id: string
          location_id: string
          location_parking_type_id: string
          session_id: string
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
        }
        ComputedFields: never
        Insert: {
          check_in_at?: string | null
          check_out_at?: string | null
          company_id: string
          created_at?: string
          days?: number | null
          id?: string
          location_id: string
          location_parking_type_id: string
          session_id: string
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Update: {
          check_in_at?: string | null
          check_out_at?: string | null
          company_id?: string
          created_at?: string
          days?: number | null
          id?: string
          location_id?: string
          location_parking_type_id?: string
          session_id?: string
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "external_exit_click_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "external_exit_click_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "external_exit_click_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "external_exit_click_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_point_proximity"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "external_exit_click_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_proximity"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "external_exit_click_location_parking_type_id_fkey"
            columns: ["location_parking_type_id"]
            isOneToOne: false
            referencedRelation: "location_parking_type"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "external_exit_click_location_parking_type_id_fkey"
            columns: ["location_parking_type_id"]
            isOneToOne: false
            referencedRelation: "wl_mirror_target"
            referencedColumns: ["location_parking_type_id"]
          },
          {
            foreignKeyName: "external_exit_click_location_parking_type_id_fkey"
            columns: ["location_parking_type_id"]
            isOneToOne: false
            referencedRelation: "wl_reconcile_target"
            referencedColumns: ["location_parking_type_id"]
          },
        ]
      }
      faq: {
        Row: {
          answer: string
          body_md: string | null
          category_id: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          destination_id: string | null
          id: string
          is_published: boolean
          location_id: string | null
          question: string
          scope: Database["public"]["Enums"]["faq_scope"]
          slug: string | null
          sort_order: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          answer: string
          body_md?: string | null
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          destination_id?: string | null
          id?: string
          is_published?: boolean
          location_id?: string | null
          question: string
          scope: Database["public"]["Enums"]["faq_scope"]
          slug?: string | null
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          answer?: string
          body_md?: string | null
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          destination_id?: string | null
          id?: string
          is_published?: boolean
          location_id?: string | null
          question?: string
          scope?: Database["public"]["Enums"]["faq_scope"]
          slug?: string | null
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "faq_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "faq_category"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "faq_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "faq_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "destination"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "faq_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "faq_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_point_proximity"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "faq_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_proximity"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "faq_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      faq_category: {
        Row: {
          created_at: string
          id: string
          label: string
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          label: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      faq_i18n: {
        Row: {
          answer: string | null
          body_md: string | null
          created_at: string
          faq_id: string
          is_published: boolean
          locale: Database["public"]["Enums"]["content_locale"]
          question: string | null
          slug: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answer?: string | null
          body_md?: string | null
          created_at?: string
          faq_id: string
          is_published?: boolean
          locale: Database["public"]["Enums"]["content_locale"]
          question?: string | null
          slug?: string | null
          updated_at?: string
        }
        Update: {
          answer?: string | null
          body_md?: string | null
          created_at?: string
          faq_id?: string
          is_published?: boolean
          locale?: Database["public"]["Enums"]["content_locale"]
          question?: string | null
          slug?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "faq_i18n_faq_id_fkey"
            columns: ["faq_id"]
            isOneToOne: false
            referencedRelation: "faq"
            referencedColumns: ["id"]
          },
        ]
      }
      fare: {
        Row: {
          benefits: NonNullable<Json>
          cancel_window_minutes: number | null
          created_at: string
          is_active: boolean
          is_popular: boolean
          label: string
          price_cents: number
          sort_order: number
          tier: Database["public"]["Enums"]["fare_tier"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          benefits?: NonNullable<Json>
          cancel_window_minutes?: number | null
          created_at?: string
          is_active?: boolean
          is_popular?: boolean
          label: string
          price_cents?: number
          sort_order: number
          tier: Database["public"]["Enums"]["fare_tier"]
          updated_at?: string
        }
        Update: {
          benefits?: NonNullable<Json>
          cancel_window_minutes?: number | null
          created_at?: string
          is_active?: boolean
          is_popular?: boolean
          label?: string
          price_cents?: number
          sort_order?: number
          tier?: Database["public"]["Enums"]["fare_tier"]
          updated_at?: string
        }
        Relationships: []
      }
      gateway_account_balance: {
        Row: {
          available_cents: number
          provider: string
          recipient_id: string
          synced_at: string
          transferred_cents: number
          waiting_cents: number
        }
        ComputedFields: never
        Insert: {
          available_cents?: number
          provider: string
          recipient_id: string
          synced_at?: string
          transferred_cents?: number
          waiting_cents?: number
        }
        Update: {
          available_cents?: number
          provider?: string
          recipient_id?: string
          synced_at?: string
          transferred_cents?: number
          waiting_cents?: number
        }
        Relationships: []
      }
      google_place_snapshot: {
        Row: {
          created_at: string
          fetch_error: string | null
          fetched_at: string
          is_hidden: boolean
          maps_uri: string | null
          place_id: string
          rating: number | null
          reviews: NonNullable<Json>
          updated_at: string
          user_rating_count: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fetch_error?: string | null
          fetched_at?: string
          is_hidden?: boolean
          maps_uri?: string | null
          place_id: string
          rating?: number | null
          reviews?: NonNullable<Json>
          updated_at?: string
          user_rating_count?: number
        }
        Update: {
          created_at?: string
          fetch_error?: string | null
          fetched_at?: string
          is_hidden?: boolean
          maps_uri?: string | null
          place_id?: string
          rating?: number | null
          reviews?: NonNullable<Json>
          updated_at?: string
          user_rating_count?: number
        }
        Relationships: []
      }
      guarantee_claim: {
        Row: {
          booking_id: string
          channel: string
          covered_cents: number
          created_at: string
          id: string
          note: string | null
          opened_at: string
          opened_by: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          channel?: string
          covered_cents?: number
          created_at?: string
          id?: string
          note?: string | null
          opened_at?: string
          opened_by?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          booking_id?: string
          channel?: string
          covered_cents?: number
          created_at?: string
          id?: string
          note?: string | null
          opened_at?: string
          opened_by?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "guarantee_claim_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "booking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guarantee_claim_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "marketing_booking_fact"
            referencedColumns: ["booking_id"]
          },
        ]
      }
      home_featured_offer: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          location_parking_type_id: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          location_parking_type_id: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          location_parking_type_id?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "home_featured_offer_location_parking_type_id_fkey"
            columns: ["location_parking_type_id"]
            isOneToOne: true
            referencedRelation: "location_parking_type"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "home_featured_offer_location_parking_type_id_fkey"
            columns: ["location_parking_type_id"]
            isOneToOne: true
            referencedRelation: "wl_mirror_target"
            referencedColumns: ["location_parking_type_id"]
          },
          {
            foreignKeyName: "home_featured_offer_location_parking_type_id_fkey"
            columns: ["location_parking_type_id"]
            isOneToOne: true
            referencedRelation: "wl_reconcile_target"
            referencedColumns: ["location_parking_type_id"]
          },
        ]
      }
      identifier_otp: {
        Row: {
          attempts: number
          channel: string
          code_hash: string
          consumed_at: string | null
          created_at: string
          expires_at: string
          id: string
          identifier: string
          requested_by: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          channel: string
          code_hash: string
          consumed_at?: string | null
          created_at?: string
          expires_at: string
          id?: string
          identifier: string
          requested_by?: string | null
        }
        Update: {
          attempts?: number
          channel?: string
          code_hash?: string
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          identifier?: string
          requested_by?: string | null
        }
        Relationships: []
      }
      identity_assertion: {
        Row: {
          api_key_id: string
          captured_at: string | null
          created_at: string
          error: string | null
          expires_at: string
          finished_at: string | null
          id: string
          ip: string | null
          new_account: boolean | null
          otp: string | null
          phone_hash: string
          profile_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          api_key_id: string
          captured_at?: string | null
          created_at?: string
          error?: string | null
          expires_at?: string
          finished_at?: string | null
          id?: string
          ip?: string | null
          new_account?: boolean | null
          otp?: string | null
          phone_hash: string
          profile_id?: string | null
          status?: string
        }
        Update: {
          api_key_id?: string
          captured_at?: string | null
          created_at?: string
          error?: string | null
          expires_at?: string
          finished_at?: string | null
          id?: string
          ip?: string | null
          new_account?: boolean | null
          otp?: string | null
          phone_hash?: string
          profile_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "identity_assertion_api_key_id_fkey"
            columns: ["api_key_id"]
            isOneToOne: false
            referencedRelation: "api_key"
            referencedColumns: ["id"]
          },
        ]
      }
      inbox_note: {
        Row: {
          attendant_id: string | null
          author_id: string | null
          author_label: string
          body: string
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          id: string
          kind: string
          previous_label: string | null
          thread_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attendant_id?: string | null
          author_id?: string | null
          author_label: string
          body: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          id?: string
          kind?: string
          previous_label?: string | null
          thread_id: string
          updated_at?: string
        }
        Update: {
          attendant_id?: string | null
          author_id?: string | null
          author_label?: string
          body?: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          id?: string
          kind?: string
          previous_label?: string | null
          thread_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      inbox_thread_attendant: {
        Row: {
          attendant_key: string
          attendant_label: string | null
          created_at: string
          thread_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attendant_key: string
          attendant_label?: string | null
          created_at?: string
          thread_id: string
          updated_at?: string
        }
        Update: {
          attendant_key?: string
          attendant_label?: string | null
          created_at?: string
          thread_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      inbox_thread_link: {
        Row: {
          booking_id: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          kind: string
          source: string
          thread_id: string
          updated_at: string
          value: string
          wl_booking_id: string | null
        }
        ComputedFields: never
        Insert: {
          booking_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          kind: string
          source: string
          thread_id: string
          updated_at?: string
          value: string
          wl_booking_id?: string | null
        }
        Update: {
          booking_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          kind?: string
          source?: string
          thread_id?: string
          updated_at?: string
          value?: string
          wl_booking_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inbox_thread_link_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "booking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inbox_thread_link_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "marketing_booking_fact"
            referencedColumns: ["booking_id"]
          },
          {
            foreignKeyName: "inbox_thread_link_wl_booking_id_fkey"
            columns: ["wl_booking_id"]
            isOneToOne: false
            referencedRelation: "wl_booking"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_access_code: {
        Row: {
          blocked_at: string | null
          blocked_by: string | null
          booking_id: string | null
          code: string
          company_id: string
          connection_id: string
          created_at: string
          delivery_id: string | null
          id: string
          status: string
          updated_at: string
          wl_order_id: number | null
        }
        ComputedFields: never
        Insert: {
          blocked_at?: string | null
          blocked_by?: string | null
          booking_id?: string | null
          code: string
          company_id: string
          connection_id: string
          created_at?: string
          delivery_id?: string | null
          id?: string
          status?: string
          updated_at?: string
          wl_order_id?: number | null
        }
        Update: {
          blocked_at?: string | null
          blocked_by?: string | null
          booking_id?: string | null
          code?: string
          company_id?: string
          connection_id?: string
          created_at?: string
          delivery_id?: string | null
          id?: string
          status?: string
          updated_at?: string
          wl_order_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "integration_access_code_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "booking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "integration_access_code_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "marketing_booking_fact"
            referencedColumns: ["booking_id"]
          },
          {
            foreignKeyName: "integration_access_code_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "integration_access_code_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "integration_access_code_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "integration_connection"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "integration_access_code_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "integration_delivery"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_attempt: {
        Row: {
          created_at: string
          delivery_id: string
          duration_ms: number | null
          error: string | null
          http_status: number | null
          id: string
          request: Json | null
          response: Json | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delivery_id: string
          duration_ms?: number | null
          error?: string | null
          http_status?: number | null
          id?: string
          request?: Json | null
          response?: Json | null
        }
        Update: {
          created_at?: string
          delivery_id?: string
          duration_ms?: number | null
          error?: string | null
          http_status?: number | null
          id?: string
          request?: Json | null
          response?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "integration_attempt_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "integration_delivery"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_connection: {
        Row: {
          auth_failed_at: string | null
          company_id: string
          config: NonNullable<Json>
          created_at: string
          created_by: string | null
          deleted_at: string | null
          enabled: boolean
          id: string
          last_test_at: string | null
          last_test_detail: string | null
          last_test_ok: boolean | null
          location_id: string
          provider: string
          secret_hint: string | null
          secret_id: string | null
          send_hub_bookings: boolean
          send_site_bookings: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_failed_at?: string | null
          company_id: string
          config?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          enabled?: boolean
          id?: string
          last_test_at?: string | null
          last_test_detail?: string | null
          last_test_ok?: boolean | null
          location_id: string
          provider: string
          secret_hint?: string | null
          secret_id?: string | null
          send_hub_bookings?: boolean
          send_site_bookings?: boolean
          updated_at?: string
        }
        Update: {
          auth_failed_at?: string | null
          company_id?: string
          config?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          enabled?: boolean
          id?: string
          last_test_at?: string | null
          last_test_detail?: string | null
          last_test_ok?: boolean | null
          location_id?: string
          provider?: string
          secret_hint?: string | null
          secret_id?: string | null
          send_hub_bookings?: boolean
          send_site_bookings?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "integration_connection_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "integration_connection_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "integration_connection_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "integration_connection_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_point_proximity"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "integration_connection_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_proximity"
            referencedColumns: ["location_id"]
          },
        ]
      }
      integration_delivery: {
        Row: {
          attempts: number
          booking_id: string | null
          company_id: string
          connection_id: string
          created_at: string
          delivered_at: string | null
          email_held_at: string | null
          external_code: string | null
          hold_released_at: string | null
          hold_until: string | null
          id: string
          idempotency_key: string
          last_error: string | null
          last_status: number | null
          max_attempts: number
          next_attempt_at: string
          operation: string
          payload: Json | null
          source: string
          status: string
          updated_at: string
          wl_order_id: number | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          booking_id?: string | null
          company_id: string
          connection_id: string
          created_at?: string
          delivered_at?: string | null
          email_held_at?: string | null
          external_code?: string | null
          hold_released_at?: string | null
          hold_until?: string | null
          id?: string
          idempotency_key: string
          last_error?: string | null
          last_status?: number | null
          max_attempts?: number
          next_attempt_at?: string
          operation?: string
          payload?: Json | null
          source: string
          status?: string
          updated_at?: string
          wl_order_id?: number | null
        }
        Update: {
          attempts?: number
          booking_id?: string | null
          company_id?: string
          connection_id?: string
          created_at?: string
          delivered_at?: string | null
          email_held_at?: string | null
          external_code?: string | null
          hold_released_at?: string | null
          hold_until?: string | null
          id?: string
          idempotency_key?: string
          last_error?: string | null
          last_status?: number | null
          max_attempts?: number
          next_attempt_at?: string
          operation?: string
          payload?: Json | null
          source?: string
          status?: string
          updated_at?: string
          wl_order_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "integration_delivery_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "booking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "integration_delivery_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "marketing_booking_fact"
            referencedColumns: ["booking_id"]
          },
          {
            foreignKeyName: "integration_delivery_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "integration_delivery_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "integration_delivery_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "integration_connection"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_chunk: {
        Row: {
          chunk_index: number
          content: string
          content_hash: string
          created_at: string
          destination_id: string | null
          embedding: string | null
          embedding_stale: boolean
          id: string
          location_id: string | null
          scope: Database["public"]["Enums"]["faq_scope"]
          source_id: string
          source_type: string
          token_estimate: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          chunk_index?: number
          content: string
          content_hash: string
          created_at?: string
          destination_id?: string | null
          embedding?: string | null
          embedding_stale?: boolean
          id?: string
          location_id?: string | null
          scope: Database["public"]["Enums"]["faq_scope"]
          source_id: string
          source_type: string
          token_estimate?: number | null
          updated_at?: string
        }
        Update: {
          chunk_index?: number
          content?: string
          content_hash?: string
          created_at?: string
          destination_id?: string | null
          embedding?: string | null
          embedding_stale?: boolean
          id?: string
          location_id?: string | null
          scope?: Database["public"]["Enums"]["faq_scope"]
          source_id?: string
          source_type?: string
          token_estimate?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_chunk_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "destination"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "knowledge_chunk_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "knowledge_chunk_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_point_proximity"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "knowledge_chunk_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_proximity"
            referencedColumns: ["location_id"]
          },
        ]
      }
      knowledge_source_queue: {
        Row: {
          attempts: number
          enqueued_at: string
          id: string
          last_error: string | null
          max_attempts: number
          next_attempt_at: string
          op: string
          source_id: string
          source_type: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          enqueued_at?: string
          id?: string
          last_error?: string | null
          max_attempts?: number
          next_attempt_at?: string
          op?: string
          source_id: string
          source_type: string
          status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          enqueued_at?: string
          id?: string
          last_error?: string | null
          max_attempts?: number
          next_attempt_at?: string
          op?: string
          source_id?: string
          source_type?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      legal_document: {
        Row: {
          created_at: string
          current_version_id: string | null
          slug: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_version_id?: string | null
          slug: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          current_version_id?: string | null
          slug?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "legal_document_current_version_fk"
            columns: ["current_version_id"]
            isOneToOne: false
            referencedRelation: "legal_document_version"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_document_version: {
        Row: {
          content: string
          document_slug: string
          id: string
          published_at: string
          published_by: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          content: string
          document_slug: string
          id?: string
          published_at?: string
          published_by?: string | null
          version: number
        }
        Update: {
          content?: string
          document_slug?: string
          id?: string
          published_at?: string
          published_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "legal_document_version_document_slug_fkey"
            columns: ["document_slug"]
            isOneToOne: false
            referencedRelation: "legal_document"
            referencedColumns: ["slug"]
          },
        ]
      }
      location: {
        Row: {
          address: string | null
          address_complement: string | null
          ads_conversion_id: string | null
          ads_conversion_label: string | null
          business_hours: Json | null
          checkout_mode: string
          checkout_mode_changed_at: string | null
          checkout_mode_changed_by: string | null
          company_id: string
          created_at: string
          deleted_at: string | null
          destination_id: string | null
          directions_text: string | null
          email: string | null
          external_ref: string | null
          ga4_measurement_id: string | null
          geog: unknown
          go2park_enabled: boolean
          go2park_whatsapp: string | null
          google_maps_url: string | null
          google_place_id: string | null
          google_place_lookup_at: string | null
          has_notice: boolean
          has_shuttle: boolean
          id: string
          is_24h: boolean
          is_draft: boolean
          is_listed: boolean
          latitude: number | null
          legal_name: string | null
          logo_dark_url: string | null
          logo_url: string | null
          longitude: number | null
          name: string
          notice: string | null
          partner_notice_md: string | null
          phone: string | null
          photos: NonNullable<Json>
          public_name: string | null
          public_slug: string | null
          reservation_policy: string | null
          review_avg: number | null
          review_count: number
          shuttle_frequency_minutes: number | null
          shuttle_to_terminal_minutes: number | null
          slug: string
          status: Database["public"]["Enums"]["entity_status"]
          tax_id: string | null
          timezone: string
          tolerance_minutes: number
          updated_at: string
          location_public_path: string | null
        }
        ComputedFields: "location_public_path"
        Insert: {
          address?: string | null
          address_complement?: string | null
          ads_conversion_id?: string | null
          ads_conversion_label?: string | null
          business_hours?: Json | null
          checkout_mode?: string
          checkout_mode_changed_at?: string | null
          checkout_mode_changed_by?: string | null
          company_id: string
          created_at?: string
          deleted_at?: string | null
          destination_id?: string | null
          directions_text?: string | null
          email?: string | null
          external_ref?: string | null
          ga4_measurement_id?: string | null
          geog?: never
          go2park_enabled?: boolean
          go2park_whatsapp?: string | null
          google_maps_url?: string | null
          google_place_id?: string | null
          google_place_lookup_at?: string | null
          has_notice?: boolean
          has_shuttle?: boolean
          id?: string
          is_24h?: boolean
          is_draft?: boolean
          is_listed?: boolean
          latitude?: number | null
          legal_name?: string | null
          logo_dark_url?: string | null
          logo_url?: string | null
          longitude?: number | null
          name: string
          notice?: string | null
          partner_notice_md?: string | null
          phone?: string | null
          photos?: NonNullable<Json>
          public_name?: string | null
          public_slug?: string | null
          reservation_policy?: string | null
          review_avg?: number | null
          review_count?: number
          shuttle_frequency_minutes?: number | null
          shuttle_to_terminal_minutes?: number | null
          slug: string
          status?: Database["public"]["Enums"]["entity_status"]
          tax_id?: string | null
          timezone?: string
          tolerance_minutes?: number
          updated_at?: string
        }
        Update: {
          address?: string | null
          address_complement?: string | null
          ads_conversion_id?: string | null
          ads_conversion_label?: string | null
          business_hours?: Json | null
          checkout_mode?: string
          checkout_mode_changed_at?: string | null
          checkout_mode_changed_by?: string | null
          company_id?: string
          created_at?: string
          deleted_at?: string | null
          destination_id?: string | null
          directions_text?: string | null
          email?: string | null
          external_ref?: string | null
          ga4_measurement_id?: string | null
          geog?: never
          go2park_enabled?: boolean
          go2park_whatsapp?: string | null
          google_maps_url?: string | null
          google_place_id?: string | null
          google_place_lookup_at?: string | null
          has_notice?: boolean
          has_shuttle?: boolean
          id?: string
          is_24h?: boolean
          is_draft?: boolean
          is_listed?: boolean
          latitude?: number | null
          legal_name?: string | null
          logo_dark_url?: string | null
          logo_url?: string | null
          longitude?: number | null
          name?: string
          notice?: string | null
          partner_notice_md?: string | null
          phone?: string | null
          photos?: NonNullable<Json>
          public_name?: string | null
          public_slug?: string | null
          reservation_policy?: string | null
          review_avg?: number | null
          review_count?: number
          shuttle_frequency_minutes?: number | null
          shuttle_to_terminal_minutes?: number | null
          slug?: string
          status?: Database["public"]["Enums"]["entity_status"]
          tax_id?: string | null
          timezone?: string
          tolerance_minutes?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "location_checkout_mode_changed_by_fkey"
            columns: ["checkout_mode_changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "location_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "location_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "location_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "destination"
            referencedColumns: ["id"]
          },
        ]
      }
      location_add_on_service: {
        Row: {
          add_on_service_id: string
          created_at: string
          id: string
          is_active: boolean
          location_id: string
          price_override: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          add_on_service_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          location_id: string
          price_override?: number | null
          updated_at?: string
        }
        Update: {
          add_on_service_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          location_id?: string
          price_override?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "location_add_on_service_add_on_service_id_fkey"
            columns: ["add_on_service_id"]
            isOneToOne: false
            referencedRelation: "add_on_service"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "location_add_on_service_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "location_add_on_service_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_point_proximity"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "location_add_on_service_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_proximity"
            referencedColumns: ["location_id"]
          },
        ]
      }
      location_address_audit: {
        Row: {
          created_at: string
          decision: string
          decision_note: string | null
          drift_m: number | null
          fetch_error: string | null
          flags: string[]
          location_id: string
          match_address: string | null
          match_business_status: string | null
          match_latitude: number | null
          match_longitude: number | null
          match_maps_url: string | null
          match_name: string | null
          match_place_id: string | null
          name_similarity: number | null
          reviewed_at: string | null
          reviewed_by: string | null
          scanned_at: string
          updated_at: string
          verified_at: string | null
          verify_status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decision?: string
          decision_note?: string | null
          drift_m?: number | null
          fetch_error?: string | null
          flags?: string[]
          location_id: string
          match_address?: string | null
          match_business_status?: string | null
          match_latitude?: number | null
          match_longitude?: number | null
          match_maps_url?: string | null
          match_name?: string | null
          match_place_id?: string | null
          name_similarity?: number | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          scanned_at?: string
          updated_at?: string
          verified_at?: string | null
          verify_status?: string
        }
        Update: {
          created_at?: string
          decision?: string
          decision_note?: string | null
          drift_m?: number | null
          fetch_error?: string | null
          flags?: string[]
          location_id?: string
          match_address?: string | null
          match_business_status?: string | null
          match_latitude?: number | null
          match_longitude?: number | null
          match_maps_url?: string | null
          match_name?: string | null
          match_place_id?: string | null
          name_similarity?: number | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          scanned_at?: string
          updated_at?: string
          verified_at?: string | null
          verify_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "location_address_audit_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: true
            referencedRelation: "location"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "location_address_audit_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: true
            referencedRelation: "location_point_proximity"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "location_address_audit_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: true
            referencedRelation: "location_proximity"
            referencedColumns: ["location_id"]
          },
        ]
      }
      location_address_change: {
        Row: {
          address_after: string | null
          address_before: string | null
          changed_at: string
          changed_by: string | null
          destination_after: string | null
          destination_before: string | null
          distance_km_after: number | null
          distance_km_before: number | null
          id: string
          latitude_after: number | null
          latitude_before: number | null
          location_id: string
          longitude_after: number | null
          longitude_before: number | null
          note: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          address_after?: string | null
          address_before?: string | null
          changed_at?: string
          changed_by?: string | null
          destination_after?: string | null
          destination_before?: string | null
          distance_km_after?: number | null
          distance_km_before?: number | null
          id?: string
          latitude_after?: number | null
          latitude_before?: number | null
          location_id: string
          longitude_after?: number | null
          longitude_before?: number | null
          note?: string | null
          source?: string
        }
        Update: {
          address_after?: string | null
          address_before?: string | null
          changed_at?: string
          changed_by?: string | null
          destination_after?: string | null
          destination_before?: string | null
          distance_km_after?: number | null
          distance_km_before?: number | null
          id?: string
          latitude_after?: number | null
          latitude_before?: number | null
          location_id?: string
          longitude_after?: number | null
          longitude_before?: number | null
          note?: string | null
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "location_address_change_destination_after_fkey"
            columns: ["destination_after"]
            isOneToOne: false
            referencedRelation: "destination"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "location_address_change_destination_before_fkey"
            columns: ["destination_before"]
            isOneToOne: false
            referencedRelation: "destination"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "location_address_change_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "location_address_change_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_point_proximity"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "location_address_change_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_proximity"
            referencedColumns: ["location_id"]
          },
        ]
      }
      location_amenity: {
        Row: {
          amenity_code: string
          location_id: string
          notes: string | null
        }
        ComputedFields: never
        Insert: {
          amenity_code: string
          location_id: string
          notes?: string | null
        }
        Update: {
          amenity_code?: string
          location_id?: string
          notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "location_amenity_amenity_code_fkey"
            columns: ["amenity_code"]
            isOneToOne: false
            referencedRelation: "amenity"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "location_amenity_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "location_amenity_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_point_proximity"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "location_amenity_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_proximity"
            referencedColumns: ["location_id"]
          },
        ]
      }
      location_parking_availability: {
        Row: {
          blocked: boolean
          booked_count: number
          date: string
          external_booked_count: number
          id: string
          location_parking_type_id: string
        }
        ComputedFields: never
        Insert: {
          blocked?: boolean
          booked_count?: number
          date: string
          external_booked_count?: number
          id?: string
          location_parking_type_id: string
        }
        Update: {
          blocked?: boolean
          booked_count?: number
          date?: string
          external_booked_count?: number
          id?: string
          location_parking_type_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "location_parking_availability_location_parking_type_id_fkey"
            columns: ["location_parking_type_id"]
            isOneToOne: false
            referencedRelation: "location_parking_type"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "location_parking_availability_location_parking_type_id_fkey"
            columns: ["location_parking_type_id"]
            isOneToOne: false
            referencedRelation: "wl_mirror_target"
            referencedColumns: ["location_parking_type_id"]
          },
          {
            foreignKeyName: "location_parking_availability_location_parking_type_id_fkey"
            columns: ["location_parking_type_id"]
            isOneToOne: false
            referencedRelation: "wl_reconcile_target"
            referencedColumns: ["location_parking_type_id"]
          },
        ]
      }
      location_parking_type: {
        Row: {
          capacity: number
          company_parking_type_id: string
          created_at: string
          directions_text: string | null
          has_minimum_date: boolean
          has_minimum_stay: boolean
          id: string
          is_active: boolean
          location_id: string
          minimum_date: string | null
          minimum_stay_unit:
            | Database["public"]["Enums"]["minimum_stay_unit"]
            | null
          minimum_stay_value: number | null
          near_capacity_message: string | null
          near_capacity_threshold: number | null
          photos: NonNullable<Json>
          updated_at: string
          video_url: string | null
          wl_category_slug: string | null
          wl_product_slug: string | null
          external_checkout_url: string | null
        }
        ComputedFields: "external_checkout_url"
        Insert: {
          capacity: number
          company_parking_type_id: string
          created_at?: string
          directions_text?: string | null
          has_minimum_date?: boolean
          has_minimum_stay?: boolean
          id?: string
          is_active?: boolean
          location_id: string
          minimum_date?: string | null
          minimum_stay_unit?:
            | Database["public"]["Enums"]["minimum_stay_unit"]
            | null
          minimum_stay_value?: number | null
          near_capacity_message?: string | null
          near_capacity_threshold?: number | null
          photos?: NonNullable<Json>
          updated_at?: string
          video_url?: string | null
          wl_category_slug?: string | null
          wl_product_slug?: string | null
        }
        Update: {
          capacity?: number
          company_parking_type_id?: string
          created_at?: string
          directions_text?: string | null
          has_minimum_date?: boolean
          has_minimum_stay?: boolean
          id?: string
          is_active?: boolean
          location_id?: string
          minimum_date?: string | null
          minimum_stay_unit?:
            | Database["public"]["Enums"]["minimum_stay_unit"]
            | null
          minimum_stay_value?: number | null
          near_capacity_message?: string | null
          near_capacity_threshold?: number | null
          photos?: NonNullable<Json>
          updated_at?: string
          video_url?: string | null
          wl_category_slug?: string | null
          wl_product_slug?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "location_parking_type_company_parking_type_id_fkey"
            columns: ["company_parking_type_id"]
            isOneToOne: false
            referencedRelation: "company_parking_type"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "location_parking_type_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "location_parking_type_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_point_proximity"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "location_parking_type_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_proximity"
            referencedColumns: ["location_id"]
          },
        ]
      }
      location_photo: {
        Row: {
          alt_text: string | null
          created_at: string
          id: string
          is_primary: boolean
          location_id: string
          sort_order: number
          url: string
        }
        ComputedFields: never
        Insert: {
          alt_text?: string | null
          created_at?: string
          id?: string
          is_primary?: boolean
          location_id: string
          sort_order?: number
          url: string
        }
        Update: {
          alt_text?: string | null
          created_at?: string
          id?: string
          is_primary?: boolean
          location_id?: string
          sort_order?: number
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "location_photo_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "location_photo_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_point_proximity"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "location_photo_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_proximity"
            referencedColumns: ["location_id"]
          },
        ]
      }
      marketing_assist_session: {
        Row: {
          conversa_id: string
          created_at: string
          ended_at: string | null
          expires_at: string
          id: string
          profile_id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          conversa_id: string
          created_at?: string
          ended_at?: string | null
          expires_at: string
          id?: string
          profile_id: string
          token_hash: string
        }
        Update: {
          conversa_id?: string
          created_at?: string
          ended_at?: string | null
          expires_at?: string
          id?: string
          profile_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketing_assist_session_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_assistant_action: {
        Row: {
          args: NonNullable<Json>
          conversa_id: string
          created_at: string
          decided_at: string | null
          erro: string | null
          expires_at: string
          id: string
          profile_id: string
          resultado: Json | null
          resumo: NonNullable<Json>
          status: string
          tool: string
        }
        ComputedFields: never
        Insert: {
          args?: NonNullable<Json>
          conversa_id: string
          created_at?: string
          decided_at?: string | null
          erro?: string | null
          expires_at?: string
          id?: string
          profile_id: string
          resultado?: Json | null
          resumo?: NonNullable<Json>
          status?: string
          tool: string
        }
        Update: {
          args?: NonNullable<Json>
          conversa_id?: string
          created_at?: string
          decided_at?: string | null
          erro?: string | null
          expires_at?: string
          id?: string
          profile_id?: string
          resultado?: Json | null
          resumo?: NonNullable<Json>
          status?: string
          tool?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketing_assistant_action_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          actor_kind: string
          actor_label: string | null
          after: Json | null
          before: Json | null
          created_at: string
          entity: string
          entity_id: string | null
          id: string
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          actor_kind: string
          actor_label?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string
          entity: string
          entity_id?: string | null
          id?: string
          reason?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_kind?: string
          actor_label?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string
          entity?: string
          entity_id?: string | null
          id?: string
          reason?: string | null
        }
        Relationships: []
      }
      marketing_campaign: {
        Row: {
          canvas: NonNullable<Json>
          created_at: string
          created_by: string | null
          deleted_at: string | null
          finished_at: string | null
          id: string
          location_ids: string[]
          name: string
          scheduled_at: string | null
          segment_id: string | null
          send_cap: number
          slug: string
          started_at: string | null
          stats: NonNullable<Json>
          status: Database["public"]["Enums"]["marketing_campaign_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          canvas?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          finished_at?: string | null
          id?: string
          location_ids?: string[]
          name: string
          scheduled_at?: string | null
          segment_id?: string | null
          send_cap?: number
          slug: string
          started_at?: string | null
          stats?: NonNullable<Json>
          status?: Database["public"]["Enums"]["marketing_campaign_status"]
          updated_at?: string
        }
        Update: {
          canvas?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          finished_at?: string | null
          id?: string
          location_ids?: string[]
          name?: string
          scheduled_at?: string | null
          segment_id?: string | null
          send_cap?: number
          slug?: string
          started_at?: string | null
          stats?: NonNullable<Json>
          status?: Database["public"]["Enums"]["marketing_campaign_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketing_campaign_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_campaign_segment_id_fkey"
            columns: ["segment_id"]
            isOneToOne: false
            referencedRelation: "marketing_segment"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_contact: {
        Row: {
          consent_at: string | null
          consent_source: string | null
          contact_key: string
          created_at: string
          custom: NonNullable<Json>
          deleted_at: string | null
          display_name: string | null
          email_consent: boolean
          id: string
          last_synced_at: string | null
          marketing_email: string | null
          marketing_phone: string | null
          owner_id: string | null
          profile_id: string | null
          source: string
          tags: string[]
          unsubscribe_token: string
          unsubscribed_at: string | null
          updated_at: string
          whatsapp_consent: boolean
        }
        ComputedFields: never
        Insert: {
          consent_at?: string | null
          consent_source?: string | null
          contact_key: string
          created_at?: string
          custom?: NonNullable<Json>
          deleted_at?: string | null
          display_name?: string | null
          email_consent?: boolean
          id?: string
          last_synced_at?: string | null
          marketing_email?: string | null
          marketing_phone?: string | null
          owner_id?: string | null
          profile_id?: string | null
          source?: string
          tags?: string[]
          unsubscribe_token?: string
          unsubscribed_at?: string | null
          updated_at?: string
          whatsapp_consent?: boolean
        }
        Update: {
          consent_at?: string | null
          consent_source?: string | null
          contact_key?: string
          created_at?: string
          custom?: NonNullable<Json>
          deleted_at?: string | null
          display_name?: string | null
          email_consent?: boolean
          id?: string
          last_synced_at?: string | null
          marketing_email?: string | null
          marketing_phone?: string | null
          owner_id?: string | null
          profile_id?: string | null
          source?: string
          tags?: string[]
          unsubscribe_token?: string
          unsubscribed_at?: string | null
          updated_at?: string
          whatsapp_consent?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "marketing_contact_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_contact_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_email_model: {
        Row: {
          blocks: NonNullable<Json>
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          id: string
          name: string
          preheader: string | null
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          blocks?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          name: string
          preheader?: string | null
          subject?: string
          updated_at?: string
        }
        Update: {
          blocks?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          name?: string
          preheader?: string | null
          subject?: string
          updated_at?: string
        }
        Relationships: []
      }
      marketing_enrollment: {
        Row: {
          campaign_id: string
          completed_at: string | null
          contact_id: string
          current_node_id: string | null
          entered_at: string
          id: string
          meta: NonNullable<Json>
          status: Database["public"]["Enums"]["marketing_enrollment_status"]
          wait_until: string | null
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          completed_at?: string | null
          contact_id: string
          current_node_id?: string | null
          entered_at?: string
          id?: string
          meta?: NonNullable<Json>
          status?: Database["public"]["Enums"]["marketing_enrollment_status"]
          wait_until?: string | null
        }
        Update: {
          campaign_id?: string
          completed_at?: string | null
          contact_id?: string
          current_node_id?: string | null
          entered_at?: string
          id?: string
          meta?: NonNullable<Json>
          status?: Database["public"]["Enums"]["marketing_enrollment_status"]
          wait_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "marketing_enrollment_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "marketing_campaign"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_enrollment_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "marketing_contact"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_lead: {
        Row: {
          auto_synced: boolean
          booking_id: string | null
          closed_at: string | null
          contact_id: string
          created_at: string
          custom: NonNullable<Json>
          deleted_at: string | null
          id: string
          location_id: string | null
          lost_reason: string | null
          owner_id: string | null
          pipeline_id: string
          sort_order: number
          source: string
          stage_changed_at: string
          stage_id: string
          title: string | null
          updated_at: string
          value_cents: number
        }
        ComputedFields: never
        Insert: {
          auto_synced?: boolean
          booking_id?: string | null
          closed_at?: string | null
          contact_id: string
          created_at?: string
          custom?: NonNullable<Json>
          deleted_at?: string | null
          id?: string
          location_id?: string | null
          lost_reason?: string | null
          owner_id?: string | null
          pipeline_id: string
          sort_order?: number
          source?: string
          stage_changed_at?: string
          stage_id: string
          title?: string | null
          updated_at?: string
          value_cents?: number
        }
        Update: {
          auto_synced?: boolean
          booking_id?: string | null
          closed_at?: string | null
          contact_id?: string
          created_at?: string
          custom?: NonNullable<Json>
          deleted_at?: string | null
          id?: string
          location_id?: string | null
          lost_reason?: string | null
          owner_id?: string | null
          pipeline_id?: string
          sort_order?: number
          source?: string
          stage_changed_at?: string
          stage_id?: string
          title?: string | null
          updated_at?: string
          value_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "marketing_lead_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "booking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_lead_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "marketing_booking_fact"
            referencedColumns: ["booking_id"]
          },
          {
            foreignKeyName: "marketing_lead_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "marketing_contact"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_lead_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_lead_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_point_proximity"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "marketing_lead_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_proximity"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "marketing_lead_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_lead_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "marketing_pipeline"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_lead_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "marketing_pipeline_stage"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_lead_activity: {
        Row: {
          actor_id: string | null
          body: string | null
          created_at: string
          id: string
          kind: string
          lead_id: string
          meta: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          body?: string | null
          created_at?: string
          id?: string
          kind?: string
          lead_id: string
          meta?: NonNullable<Json>
        }
        Update: {
          actor_id?: string | null
          body?: string | null
          created_at?: string
          id?: string
          kind?: string
          lead_id?: string
          meta?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "marketing_lead_activity_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_lead_activity_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "marketing_lead"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_link: {
        Row: {
          campaign_id: string
          click_count: number
          code: string
          created_at: string
          first_clicked_at: string | null
          id: string
          last_clicked_at: string | null
          message_id: string
          position: number
          url: string
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          click_count?: number
          code: string
          created_at?: string
          first_clicked_at?: string | null
          id?: string
          last_clicked_at?: string | null
          message_id: string
          position?: number
          url: string
        }
        Update: {
          campaign_id?: string
          click_count?: number
          code?: string
          created_at?: string
          first_clicked_at?: string | null
          id?: string
          last_clicked_at?: string | null
          message_id?: string
          position?: number
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketing_link_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "marketing_campaign"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_link_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "marketing_message"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_message: {
        Row: {
          billable: boolean | null
          body: string | null
          campaign_id: string | null
          channel: Database["public"]["Enums"]["marketing_channel"]
          contact_id: string
          cost_brl: number | null
          created_at: string
          delivered_at: string | null
          enrollment_id: string | null
          error: string | null
          id: string
          node_id: string | null
          open_count: number
          opened_at: string | null
          pricing_category: string | null
          provider_id: string | null
          provider_status: string | null
          read_at: string | null
          sent_at: string | null
          status: Database["public"]["Enums"]["marketing_message_status"]
          subject: string | null
          template_name: string | null
          to_address: string | null
          track_code: string | null
        }
        ComputedFields: never
        Insert: {
          billable?: boolean | null
          body?: string | null
          campaign_id?: string | null
          channel: Database["public"]["Enums"]["marketing_channel"]
          contact_id: string
          cost_brl?: number | null
          created_at?: string
          delivered_at?: string | null
          enrollment_id?: string | null
          error?: string | null
          id?: string
          node_id?: string | null
          open_count?: number
          opened_at?: string | null
          pricing_category?: string | null
          provider_id?: string | null
          provider_status?: string | null
          read_at?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["marketing_message_status"]
          subject?: string | null
          template_name?: string | null
          to_address?: string | null
          track_code?: string | null
        }
        Update: {
          billable?: boolean | null
          body?: string | null
          campaign_id?: string | null
          channel?: Database["public"]["Enums"]["marketing_channel"]
          contact_id?: string
          cost_brl?: number | null
          created_at?: string
          delivered_at?: string | null
          enrollment_id?: string | null
          error?: string | null
          id?: string
          node_id?: string | null
          open_count?: number
          opened_at?: string | null
          pricing_category?: string | null
          provider_id?: string | null
          provider_status?: string | null
          read_at?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["marketing_message_status"]
          subject?: string | null
          template_name?: string | null
          to_address?: string | null
          track_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "marketing_message_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "marketing_campaign"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_message_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "marketing_contact"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_message_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "marketing_enrollment"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_pipeline: {
        Row: {
          column_prefs: NonNullable<Json>
          created_at: string
          id: string
          is_default: boolean
          name: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          column_prefs?: NonNullable<Json>
          created_at?: string
          id?: string
          is_default?: boolean
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          column_prefs?: NonNullable<Json>
          created_at?: string
          id?: string
          is_default?: boolean
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      marketing_pipeline_stage: {
        Row: {
          color: string
          created_at: string
          id: string
          is_lost: boolean
          is_won: boolean
          name: string
          pipeline_id: string
          sort_order: number
          stage_key: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          id?: string
          is_lost?: boolean
          is_won?: boolean
          name: string
          pipeline_id: string
          sort_order?: number
          stage_key?: string | null
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          is_lost?: boolean
          is_won?: boolean
          name?: string
          pipeline_id?: string
          sort_order?: number
          stage_key?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketing_pipeline_stage_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "marketing_pipeline"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_segment: {
        Row: {
          created_at: string
          created_by: string | null
          definition: NonNullable<Json>
          deleted_at: string | null
          description: string | null
          id: string
          is_system: boolean
          location_ids: string[]
          name: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          definition?: NonNullable<Json>
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_system?: boolean
          location_ids?: string[]
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          definition?: NonNullable<Json>
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_system?: boolean
          location_ids?: string[]
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketing_segment_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_suppression: {
        Row: {
          channel: Database["public"]["Enums"]["marketing_channel"]
          contact_key: string
          created_at: string
          id: string
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          channel: Database["public"]["Enums"]["marketing_channel"]
          contact_key: string
          created_at?: string
          id?: string
          reason?: string | null
        }
        Update: {
          channel?: Database["public"]["Enums"]["marketing_channel"]
          contact_key?: string
          created_at?: string
          id?: string
          reason?: string | null
        }
        Relationships: []
      }
      membership: {
        Row: {
          completed_bookings: number
          created_at: string
          last_booking_at: string | null
          profile_id: string
          tier_code: string
          tier_since: string
          updated_at: string
          window_bookings: number
        }
        ComputedFields: never
        Insert: {
          completed_bookings?: number
          created_at?: string
          last_booking_at?: string | null
          profile_id: string
          tier_code?: string
          tier_since?: string
          updated_at?: string
          window_bookings?: number
        }
        Update: {
          completed_bookings?: number
          created_at?: string
          last_booking_at?: string | null
          profile_id?: string
          tier_code?: string
          tier_since?: string
          updated_at?: string
          window_bookings?: number
        }
        Relationships: [
          {
            foreignKeyName: "membership_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "membership_tier_code_fkey"
            columns: ["tier_code"]
            isOneToOne: false
            referencedRelation: "membership_tier"
            referencedColumns: ["code"]
          },
        ]
      }
      membership_tier: {
        Row: {
          cashback_bps: number
          code: string
          created_at: string
          is_invite_only: boolean
          min_bookings: number
          name: string
          perks: NonNullable<Json>
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cashback_bps?: number
          code: string
          created_at?: string
          is_invite_only?: boolean
          min_bookings: number
          name: string
          perks?: NonNullable<Json>
          sort_order: number
          updated_at?: string
        }
        Update: {
          cashback_bps?: number
          code?: string
          created_at?: string
          is_invite_only?: boolean
          min_bookings?: number
          name?: string
          perks?: NonNullable<Json>
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      notification_log: {
        Row: {
          booking_id: string
          channel: string
          created_at: string
          destination: string | null
          error: string | null
          event: string
          external_id: string | null
          id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          channel: string
          created_at?: string
          destination?: string | null
          error?: string | null
          event: string
          external_id?: string | null
          id?: string
          status: string
        }
        Update: {
          booking_id?: string
          channel?: string
          created_at?: string
          destination?: string | null
          error?: string | null
          event?: string
          external_id?: string | null
          id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_log_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "booking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_log_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "marketing_booking_fact"
            referencedColumns: ["booking_id"]
          },
        ]
      }
      operator_assist_session: {
        Row: {
          company_id: string
          created_at: string
          expires_at: string
          id: string
          profile_id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          expires_at: string
          id?: string
          profile_id: string
          token_hash: string
        }
        Update: {
          company_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          profile_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "operator_assist_session_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operator_assist_session_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "operator_assist_session_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      operator_assistant_action: {
        Row: {
          booking_id: string
          company_id: string
          created_at: string
          decided_at: string | null
          effect_cents: number | null
          error: string | null
          expires_at: string
          id: string
          kind: string
          params: NonNullable<Json>
          profile_id: string
          result: Json | null
          status: string
          summary: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          company_id: string
          created_at?: string
          decided_at?: string | null
          effect_cents?: number | null
          error?: string | null
          expires_at?: string
          id?: string
          kind: string
          params?: NonNullable<Json>
          profile_id: string
          result?: Json | null
          status?: string
          summary: string
        }
        Update: {
          booking_id?: string
          company_id?: string
          created_at?: string
          decided_at?: string | null
          effect_cents?: number | null
          error?: string | null
          expires_at?: string
          id?: string
          kind?: string
          params?: NonNullable<Json>
          profile_id?: string
          result?: Json | null
          status?: string
          summary?: string
        }
        Relationships: [
          {
            foreignKeyName: "operator_assistant_action_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "booking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operator_assistant_action_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "marketing_booking_fact"
            referencedColumns: ["booking_id"]
          },
          {
            foreignKeyName: "operator_assistant_action_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operator_assistant_action_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "operator_assistant_action_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      operator_assistant_company: {
        Row: {
          company_id: string
          created_at: string
          enabled_by: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          enabled_by?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          enabled_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "operator_assistant_company_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operator_assistant_company_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
        ]
      }
      operator_assistant_gap: {
        Row: {
          article_id: string | null
          booking_code: string | null
          company_id: string | null
          context: string | null
          created_at: string
          id: string
          profile_id: string | null
          question: string
          resolution_note: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          article_id?: string | null
          booking_code?: string | null
          company_id?: string | null
          context?: string | null
          created_at?: string
          id?: string
          profile_id?: string | null
          question: string
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
        }
        Update: {
          article_id?: string | null
          booking_code?: string | null
          company_id?: string | null
          context?: string | null
          created_at?: string
          id?: string
          profile_id?: string | null
          question?: string
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "operator_assistant_gap_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "operator_playbook_article"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operator_assistant_gap_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operator_assistant_gap_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "operator_assistant_gap_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operator_assistant_gap_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      operator_assistant_message: {
        Row: {
          action_ids: string[]
          booking_code: string | null
          company_id: string
          content: string
          conversation_id: string
          created_at: string
          error: string | null
          id: string
          page: string | null
          profile_id: string
          role: string
          used_tools: string[]
        }
        ComputedFields: never
        Insert: {
          action_ids?: string[]
          booking_code?: string | null
          company_id: string
          content: string
          conversation_id: string
          created_at?: string
          error?: string | null
          id?: string
          page?: string | null
          profile_id: string
          role: string
          used_tools?: string[]
        }
        Update: {
          action_ids?: string[]
          booking_code?: string | null
          company_id?: string
          content?: string
          conversation_id?: string
          created_at?: string
          error?: string | null
          id?: string
          page?: string | null
          profile_id?: string
          role?: string
          used_tools?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "operator_assistant_message_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operator_assistant_message_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "operator_assistant_message_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      operator_knowledge_chunk: {
        Row: {
          chunk_index: number
          content: string
          content_hash: string
          created_at: string
          destination_id: string | null
          embedding: string | null
          embedding_stale: boolean
          id: string
          location_id: string | null
          scope: Database["public"]["Enums"]["faq_scope"]
          source_id: string
          source_type: string
          token_estimate: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          chunk_index: number
          content: string
          content_hash: string
          created_at?: string
          destination_id?: string | null
          embedding?: string | null
          embedding_stale?: boolean
          id?: string
          location_id?: string | null
          scope?: Database["public"]["Enums"]["faq_scope"]
          source_id: string
          source_type: string
          token_estimate?: number | null
          updated_at?: string
        }
        Update: {
          chunk_index?: number
          content?: string
          content_hash?: string
          created_at?: string
          destination_id?: string | null
          embedding?: string | null
          embedding_stale?: boolean
          id?: string
          location_id?: string | null
          scope?: Database["public"]["Enums"]["faq_scope"]
          source_id?: string
          source_type?: string
          token_estimate?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      operator_playbook_article: {
        Row: {
          body_md: string
          category: string
          created_at: string
          deleted_at: string | null
          id: string
          is_published: boolean
          slug: string
          sort_order: number
          title: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          body_md: string
          category: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          is_published?: boolean
          slug: string
          sort_order?: number
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          body_md?: string
          category?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          is_published?: boolean
          slug?: string
          sort_order?: number
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "operator_playbook_article_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      otp_request_log: {
        Row: {
          created_at: string
          id: string
          identifier_hash: string
          ip: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          identifier_hash: string
          ip?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          identifier_hash?: string
          ip?: string | null
        }
        Relationships: []
      }
      otp_verify_log: {
        Row: {
          created_at: string
          id: string
          identifier_hash: string
          ip: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          identifier_hash: string
          ip?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          identifier_hash?: string
          ip?: string | null
        }
        Relationships: []
      }
      parking_type: {
        Row: {
          code: string
          created_at: string
          description: string | null
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          description?: string | null
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      partner_contract_version: {
        Row: {
          body: string
          created_at: string
          published_at: string | null
          sha256: string
          version: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          published_at?: string | null
          sha256: string
          version: string
        }
        Update: {
          body?: string
          created_at?: string
          published_at?: string | null
          sha256?: string
          version?: string
        }
        Relationships: []
      }
      partner_digest_log: {
        Row: {
          company_id: string
          created_at: string
          digest_date: string
          entradas: number
          novas: number
          recipients: number
          saidas: number
          sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          digest_date: string
          entradas?: number
          novas?: number
          recipients?: number
          saidas?: number
          sent_at?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          digest_date?: string
          entradas?: number
          novas?: number
          recipients?: number
          saidas?: number
          sent_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "partner_digest_log_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partner_digest_log_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
        ]
      }
      partner_lead: {
        Row: {
          city: string | null
          company_name: string | null
          contact_email: string
          contact_name: string | null
          contact_phone: string | null
          created_at: string
          estimated_spots: number | null
          id: string
          referrer: string | null
          state: string | null
          status: string
          step: number
          updated_at: string
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          company_name?: string | null
          contact_email: string
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          estimated_spots?: number | null
          id?: string
          referrer?: string | null
          state?: string | null
          status?: string
          step?: number
          updated_at?: string
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Update: {
          city?: string | null
          company_name?: string | null
          contact_email?: string
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          estimated_spots?: number | null
          id?: string
          referrer?: string | null
          state?: string | null
          status?: string
          step?: number
          updated_at?: string
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Relationships: []
      }
      payment: {
        Row: {
          amount: number
          anticipation_comp_cents: number | null
          anticipation_credit_cents: number
          anticipation_estimate_cents: number | null
          anticipation_fee_movepark_cents: number | null
          anticipation_fee_partner_cents: number | null
          anticipation_reread_at: string | null
          booking_id: string
          chargeback_debt_cents: number | null
          created_at: string
          currency: string
          date_change_check_in_at: string | null
          date_change_check_out_at: string | null
          date_change_partner_refund_frac: number
          date_change_quote: Json | null
          date_change_refunded_cents: number
          debt_email_sent_at: string | null
          debt_recovered_cents: number
          debt_reservation_id: string | null
          expires_at: string | null
          fare_target_tier: Database["public"]["Enums"]["fare_tier"] | null
          fee_credit_reservation_id: string | null
          fee_credit_returned_cents: number
          gateway_fee_cents: number | null
          gateway_fee_synced_at: string | null
          id: string
          installments: number | null
          kind: string
          method: string | null
          paid_at: string | null
          partner_release_at: string | null
          pix_qr_code: string | null
          pix_qr_code_url: string | null
          provider: string
          provider_charge_id: string | null
          provider_payment_id: string | null
          refund_absorbed_by_master: boolean
          refund_keeps_booking: boolean
          refund_partner_balance_cents: number | null
          refund_partner_cents: number
          refund_reason: string | null
          refund_requested_by: string | null
          refund_split: Json | null
          refunded_amount: number | null
          refunded_at: string | null
          split: Json | null
          split_sent_to_gateway: boolean | null
          status: Database["public"]["Enums"]["payment_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          anticipation_comp_cents?: number | null
          anticipation_credit_cents?: number
          anticipation_estimate_cents?: number | null
          anticipation_fee_movepark_cents?: number | null
          anticipation_fee_partner_cents?: number | null
          anticipation_reread_at?: string | null
          booking_id: string
          chargeback_debt_cents?: number | null
          created_at?: string
          currency?: string
          date_change_check_in_at?: string | null
          date_change_check_out_at?: string | null
          date_change_partner_refund_frac?: number
          date_change_quote?: Json | null
          date_change_refunded_cents?: number
          debt_email_sent_at?: string | null
          debt_recovered_cents?: number
          debt_reservation_id?: string | null
          expires_at?: string | null
          fare_target_tier?: Database["public"]["Enums"]["fare_tier"] | null
          fee_credit_reservation_id?: string | null
          fee_credit_returned_cents?: number
          gateway_fee_cents?: number | null
          gateway_fee_synced_at?: string | null
          id?: string
          installments?: number | null
          kind?: string
          method?: string | null
          paid_at?: string | null
          partner_release_at?: string | null
          pix_qr_code?: string | null
          pix_qr_code_url?: string | null
          provider: string
          provider_charge_id?: string | null
          provider_payment_id?: string | null
          refund_absorbed_by_master?: boolean
          refund_keeps_booking?: boolean
          refund_partner_balance_cents?: number | null
          refund_partner_cents?: number
          refund_reason?: string | null
          refund_requested_by?: string | null
          refund_split?: Json | null
          refunded_amount?: number | null
          refunded_at?: string | null
          split?: Json | null
          split_sent_to_gateway?: boolean | null
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
        }
        Update: {
          amount?: number
          anticipation_comp_cents?: number | null
          anticipation_credit_cents?: number
          anticipation_estimate_cents?: number | null
          anticipation_fee_movepark_cents?: number | null
          anticipation_fee_partner_cents?: number | null
          anticipation_reread_at?: string | null
          booking_id?: string
          chargeback_debt_cents?: number | null
          created_at?: string
          currency?: string
          date_change_check_in_at?: string | null
          date_change_check_out_at?: string | null
          date_change_partner_refund_frac?: number
          date_change_quote?: Json | null
          date_change_refunded_cents?: number
          debt_email_sent_at?: string | null
          debt_recovered_cents?: number
          debt_reservation_id?: string | null
          expires_at?: string | null
          fare_target_tier?: Database["public"]["Enums"]["fare_tier"] | null
          fee_credit_reservation_id?: string | null
          fee_credit_returned_cents?: number
          gateway_fee_cents?: number | null
          gateway_fee_synced_at?: string | null
          id?: string
          installments?: number | null
          kind?: string
          method?: string | null
          paid_at?: string | null
          partner_release_at?: string | null
          pix_qr_code?: string | null
          pix_qr_code_url?: string | null
          provider?: string
          provider_charge_id?: string | null
          provider_payment_id?: string | null
          refund_absorbed_by_master?: boolean
          refund_keeps_booking?: boolean
          refund_partner_balance_cents?: number | null
          refund_partner_cents?: number
          refund_reason?: string | null
          refund_requested_by?: string | null
          refund_split?: Json | null
          refunded_amount?: number | null
          refunded_at?: string | null
          split?: Json | null
          split_sent_to_gateway?: boolean | null
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "booking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "marketing_booking_fact"
            referencedColumns: ["booking_id"]
          },
          {
            foreignKeyName: "payment_refund_requested_by_fkey"
            columns: ["refund_requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_charge_lock: {
        Row: {
          booking_id: string
          created_at: string
          locked_until: string
          token: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          created_at?: string
          locked_until: string
          token: string
        }
        Update: {
          booking_id?: string
          created_at?: string
          locked_until?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_charge_lock_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "booking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_charge_lock_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "marketing_booking_fact"
            referencedColumns: ["booking_id"]
          },
        ]
      }
      payment_gateway_event: {
        Row: {
          booking_id: string | null
          created_at: string
          http_status: number | null
          id: string
          kind: string
          note: string | null
          payment_id: string | null
          provider: string
          request: Json | null
          response: Json | null
        }
        ComputedFields: never
        Insert: {
          booking_id?: string | null
          created_at?: string
          http_status?: number | null
          id?: string
          kind: string
          note?: string | null
          payment_id?: string | null
          provider?: string
          request?: Json | null
          response?: Json | null
        }
        Update: {
          booking_id?: string | null
          created_at?: string
          http_status?: number | null
          id?: string
          kind?: string
          note?: string | null
          payment_id?: string | null
          provider?: string
          request?: Json | null
          response?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_gateway_event_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "booking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_gateway_event_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "marketing_booking_fact"
            referencedColumns: ["booking_id"]
          },
          {
            foreignKeyName: "payment_gateway_event_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payment"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_method: {
        Row: {
          brand: string
          created_at: string
          deleted_at: string | null
          expiry_month: number | null
          expiry_year: number | null
          holder_name: string | null
          id: string
          is_default: boolean
          last4: string
          profile_id: string
          provider: string
          provider_token: string | null
        }
        ComputedFields: never
        Insert: {
          brand: string
          created_at?: string
          deleted_at?: string | null
          expiry_month?: number | null
          expiry_year?: number | null
          holder_name?: string | null
          id?: string
          is_default?: boolean
          last4: string
          profile_id: string
          provider?: string
          provider_token?: string | null
        }
        Update: {
          brand?: string
          created_at?: string
          deleted_at?: string | null
          expiry_month?: number | null
          expiry_year?: number | null
          holder_name?: string | null
          id?: string
          is_default?: boolean
          last4?: string
          profile_id?: string
          provider?: string
          provider_token?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_method_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_webhook_event: {
        Row: {
          id: string
          processed_at: string | null
          provider: string
          received_at: string
          type: string | null
        }
        ComputedFields: never
        Insert: {
          id: string
          processed_at?: string | null
          provider?: string
          received_at?: string
          type?: string | null
        }
        Update: {
          id?: string
          processed_at?: string | null
          provider?: string
          received_at?: string
          type?: string | null
        }
        Relationships: []
      }
      payout_anticipation: {
        Row: {
          amount_cents: number | null
          anticipation_fee_cents: number | null
          company_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          external_id: string | null
          fee_borne_by: string
          fee_cents: number | null
          id: string
          payment_date: string | null
          provider: string
          requested_cents: number
          status: string
          timeframe: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number | null
          anticipation_fee_cents?: number | null
          company_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          external_id?: string | null
          fee_borne_by: string
          fee_cents?: number | null
          id?: string
          payment_date?: string | null
          provider?: string
          requested_cents: number
          status: string
          timeframe?: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number | null
          anticipation_fee_cents?: number | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          external_id?: string | null
          fee_borne_by?: string
          fee_cents?: number | null
          id?: string
          payment_date?: string | null
          provider?: string
          requested_cents?: number
          status?: string
          timeframe?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payout_anticipation_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payout_anticipation_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
        ]
      }
      payout_auto_cycle: {
        Row: {
          amount_cents: number | null
          available_cents: number | null
          company_id: string
          created_at: string
          cycle_month: string
          id: string
          outcome: string
          ran_at: string
          reason: string | null
          scheduled_for: string
          updated_at: string
          withdrawal_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number | null
          available_cents?: number | null
          company_id: string
          created_at?: string
          cycle_month: string
          id?: string
          outcome?: string
          ran_at?: string
          reason?: string | null
          scheduled_for: string
          updated_at?: string
          withdrawal_id?: string | null
        }
        Update: {
          amount_cents?: number | null
          available_cents?: number | null
          company_id?: string
          created_at?: string
          cycle_month?: string
          id?: string
          outcome?: string
          ran_at?: string
          reason?: string | null
          scheduled_for?: string
          updated_at?: string
          withdrawal_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payout_auto_cycle_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payout_auto_cycle_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "payout_auto_cycle_withdrawal_id_fkey"
            columns: ["withdrawal_id"]
            isOneToOne: false
            referencedRelation: "payout_withdrawal"
            referencedColumns: ["id"]
          },
        ]
      }
      payout_debt_reservation: {
        Row: {
          amount_cents: number
          company_id: string
          consumed_by_payment_id: string | null
          created_at: string
          expires_at: string
          id: string
          provider: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          company_id: string
          consumed_by_payment_id?: string | null
          created_at?: string
          expires_at: string
          id?: string
          provider?: string
        }
        Update: {
          amount_cents?: number
          company_id?: string
          consumed_by_payment_id?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          provider?: string
        }
        Relationships: [
          {
            foreignKeyName: "payout_debt_reservation_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payout_debt_reservation_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "payout_debt_reservation_consumed_by_payment_id_fkey"
            columns: ["consumed_by_payment_id"]
            isOneToOne: false
            referencedRelation: "payment"
            referencedColumns: ["id"]
          },
        ]
      }
      payout_debt_settlement: {
        Row: {
          amount_cents: number
          company_id: string
          created_at: string
          deleted_at: string | null
          id: string
          kind: string
          note: string | null
          provider: string
          recorded_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          company_id: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          kind: string
          note?: string | null
          provider?: string
          recorded_by?: string | null
        }
        Update: {
          amount_cents?: number
          company_id?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          kind?: string
          note?: string | null
          provider?: string
          recorded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payout_debt_settlement_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payout_debt_settlement_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "payout_debt_settlement_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payout_fee_credit_reservation: {
        Row: {
          amount_cents: number
          company_id: string
          consumed_by_payment_id: string | null
          created_at: string
          expires_at: string
          id: string
          provider: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          company_id: string
          consumed_by_payment_id?: string | null
          created_at?: string
          expires_at: string
          id?: string
          provider?: string
        }
        Update: {
          amount_cents?: number
          company_id?: string
          consumed_by_payment_id?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          provider?: string
        }
        Relationships: [
          {
            foreignKeyName: "payout_fee_credit_reservation_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payout_fee_credit_reservation_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "payout_fee_credit_reservation_consumed_by_payment_id_fkey"
            columns: ["consumed_by_payment_id"]
            isOneToOne: false
            referencedRelation: "payment"
            referencedColumns: ["id"]
          },
        ]
      }
      payout_recipient: {
        Row: {
          anticipation_days: number[] | null
          anticipation_delay: number | null
          anticipation_enabled: boolean | null
          anticipation_type: string | null
          anticipation_volume_percentage: number | null
          balance_available_cents: number | null
          balance_synced_at: string | null
          balance_transferred_cents: number | null
          balance_waiting_cents: number | null
          company_id: string
          created_at: string
          deleted_at: string | null
          external_recipient_id: string | null
          gateway_missing_at: string | null
          id: string
          kyc_link_email_sent_at: string | null
          kyc_url: string | null
          kyc_url_expires_at: string | null
          last_provider_status: string | null
          provider: string
          requirements: NonNullable<Json>
          status: Database["public"]["Enums"]["payout_recipient_status"]
          transfer_day: number | null
          transfer_enabled: boolean | null
          transfer_interval: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          anticipation_days?: number[] | null
          anticipation_delay?: number | null
          anticipation_enabled?: boolean | null
          anticipation_type?: string | null
          anticipation_volume_percentage?: number | null
          balance_available_cents?: number | null
          balance_synced_at?: string | null
          balance_transferred_cents?: number | null
          balance_waiting_cents?: number | null
          company_id: string
          created_at?: string
          deleted_at?: string | null
          external_recipient_id?: string | null
          gateway_missing_at?: string | null
          id?: string
          kyc_link_email_sent_at?: string | null
          kyc_url?: string | null
          kyc_url_expires_at?: string | null
          last_provider_status?: string | null
          provider?: string
          requirements?: NonNullable<Json>
          status?: Database["public"]["Enums"]["payout_recipient_status"]
          transfer_day?: number | null
          transfer_enabled?: boolean | null
          transfer_interval?: string | null
          updated_at?: string
        }
        Update: {
          anticipation_days?: number[] | null
          anticipation_delay?: number | null
          anticipation_enabled?: boolean | null
          anticipation_type?: string | null
          anticipation_volume_percentage?: number | null
          balance_available_cents?: number | null
          balance_synced_at?: string | null
          balance_transferred_cents?: number | null
          balance_waiting_cents?: number | null
          company_id?: string
          created_at?: string
          deleted_at?: string | null
          external_recipient_id?: string | null
          gateway_missing_at?: string | null
          id?: string
          kyc_link_email_sent_at?: string | null
          kyc_url?: string | null
          kyc_url_expires_at?: string | null
          last_provider_status?: string | null
          provider?: string
          requirements?: NonNullable<Json>
          status?: Database["public"]["Enums"]["payout_recipient_status"]
          transfer_day?: number | null
          transfer_enabled?: boolean | null
          transfer_interval?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payout_recipient_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payout_recipient_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
        ]
      }
      payout_recipient_event: {
        Row: {
          created_at: string
          http_status: number | null
          id: string
          kind: string
          payout_recipient_id: string
          request: Json | null
          response: Json | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          http_status?: number | null
          id?: string
          kind: string
          payout_recipient_id: string
          request?: Json | null
          response?: Json | null
        }
        Update: {
          created_at?: string
          http_status?: number | null
          id?: string
          kind?: string
          payout_recipient_id?: string
          request?: Json | null
          response?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "payout_recipient_event_payout_recipient_id_fkey"
            columns: ["payout_recipient_id"]
            isOneToOne: false
            referencedRelation: "payout_recipient"
            referencedColumns: ["id"]
          },
        ]
      }
      payout_refund_manual: {
        Row: {
          amount_cents: number
          booking_id: string
          created_at: string
          created_by: string | null
          gateway_response: Json | null
          id: string
          note: string | null
          paid_at: string | null
          paid_by: string | null
          payment_id: string
          reason: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          booking_id: string
          created_at?: string
          created_by?: string | null
          gateway_response?: Json | null
          id?: string
          note?: string | null
          paid_at?: string | null
          paid_by?: string | null
          payment_id: string
          reason: string
          status?: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          booking_id?: string
          created_at?: string
          created_by?: string | null
          gateway_response?: Json | null
          id?: string
          note?: string | null
          paid_at?: string | null
          paid_by?: string | null
          payment_id?: string
          reason?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payout_refund_manual_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "booking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payout_refund_manual_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "marketing_booking_fact"
            referencedColumns: ["booking_id"]
          },
          {
            foreignKeyName: "payout_refund_manual_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payout_refund_manual_paid_by_fkey"
            columns: ["paid_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payout_refund_manual_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payment"
            referencedColumns: ["id"]
          },
        ]
      }
      payout_transfer: {
        Row: {
          amount_cents: number
          company_id: string
          created_at: string
          deleted_at: string | null
          external_transfer_id: string | null
          failed_reason: string | null
          id: string
          idempotency_key: string
          paid_at: string | null
          provider: string
          raw: Json | null
          requested_at: string
          requested_by: string | null
          source_recipient_id: string
          status: Database["public"]["Enums"]["payout_withdrawal_status"]
          target_recipient_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          company_id: string
          created_at?: string
          deleted_at?: string | null
          external_transfer_id?: string | null
          failed_reason?: string | null
          id?: string
          idempotency_key: string
          paid_at?: string | null
          provider?: string
          raw?: Json | null
          requested_at?: string
          requested_by?: string | null
          source_recipient_id: string
          status?: Database["public"]["Enums"]["payout_withdrawal_status"]
          target_recipient_id: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          company_id?: string
          created_at?: string
          deleted_at?: string | null
          external_transfer_id?: string | null
          failed_reason?: string | null
          id?: string
          idempotency_key?: string
          paid_at?: string | null
          provider?: string
          raw?: Json | null
          requested_at?: string
          requested_by?: string | null
          source_recipient_id?: string
          status?: Database["public"]["Enums"]["payout_withdrawal_status"]
          target_recipient_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payout_transfer_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payout_transfer_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "payout_transfer_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payout_withdrawal: {
        Row: {
          amount_cents: number
          company_id: string
          created_at: string
          cycle_id: string | null
          deleted_at: string | null
          expected_at: string | null
          external_recipient_id: string | null
          external_transfer_id: string
          failure_reason: string | null
          fee_borne_by: string
          fee_cents: number
          gateway_status: string | null
          id: string
          origin: string
          paid_at: string | null
          provider: string
          raw: Json | null
          requested_at: string | null
          requested_email_sent_at: string | null
          settled_email_sent_at: string | null
          status: Database["public"]["Enums"]["payout_withdrawal_status"]
          synced_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          company_id: string
          created_at?: string
          cycle_id?: string | null
          deleted_at?: string | null
          expected_at?: string | null
          external_recipient_id?: string | null
          external_transfer_id: string
          failure_reason?: string | null
          fee_borne_by?: string
          fee_cents?: number
          gateway_status?: string | null
          id?: string
          origin?: string
          paid_at?: string | null
          provider?: string
          raw?: Json | null
          requested_at?: string | null
          requested_email_sent_at?: string | null
          settled_email_sent_at?: string | null
          status?: Database["public"]["Enums"]["payout_withdrawal_status"]
          synced_at?: string | null
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          company_id?: string
          created_at?: string
          cycle_id?: string | null
          deleted_at?: string | null
          expected_at?: string | null
          external_recipient_id?: string | null
          external_transfer_id?: string
          failure_reason?: string | null
          fee_borne_by?: string
          fee_cents?: number
          gateway_status?: string | null
          id?: string
          origin?: string
          paid_at?: string | null
          provider?: string
          raw?: Json | null
          requested_at?: string | null
          requested_email_sent_at?: string | null
          settled_email_sent_at?: string | null
          status?: Database["public"]["Enums"]["payout_withdrawal_status"]
          synced_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payout_withdrawal_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payout_withdrawal_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "payout_withdrawal_cycle_fk"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "payout_auto_cycle"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_member_scope: {
        Row: {
          created_at: string
          granted_by: string | null
          scope: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          granted_by?: string | null
          scope: string
          user_id: string
        }
        Update: {
          created_at?: string
          granted_by?: string | null
          scope?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_member_scope_scope_fkey"
            columns: ["scope"]
            isOneToOne: false
            referencedRelation: "api_scope"
            referencedColumns: ["scope"]
          },
        ]
      }
      pricing_hourly_bracket: {
        Row: {
          from_minutes: number
          id: string
          is_old_price: boolean
          price: number
          pricing_rule_id: string
          to_minutes: number | null
        }
        ComputedFields: never
        Insert: {
          from_minutes: number
          id?: string
          is_old_price?: boolean
          price: number
          pricing_rule_id: string
          to_minutes?: number | null
        }
        Update: {
          from_minutes?: number
          id?: string
          is_old_price?: boolean
          price?: number
          pricing_rule_id?: string
          to_minutes?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "pricing_hourly_bracket_pricing_rule_id_fkey"
            columns: ["pricing_rule_id"]
            isOneToOne: false
            referencedRelation: "pricing_rule"
            referencedColumns: ["id"]
          },
        ]
      }
      pricing_mirror_run: {
        Row: {
          after: Json | null
          anomalies: NonNullable<Json>
          before: Json | null
          calls: number
          created_at: string
          detail: NonNullable<Json>
          id: string
          kind: string
          location_parking_type_id: string
        }
        ComputedFields: never
        Insert: {
          after?: Json | null
          anomalies?: NonNullable<Json>
          before?: Json | null
          calls?: number
          created_at?: string
          detail?: NonNullable<Json>
          id?: string
          kind: string
          location_parking_type_id: string
        }
        Update: {
          after?: Json | null
          anomalies?: NonNullable<Json>
          before?: Json | null
          calls?: number
          created_at?: string
          detail?: NonNullable<Json>
          id?: string
          kind?: string
          location_parking_type_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pricing_mirror_run_location_parking_type_id_fkey"
            columns: ["location_parking_type_id"]
            isOneToOne: false
            referencedRelation: "location_parking_type"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_mirror_run_location_parking_type_id_fkey"
            columns: ["location_parking_type_id"]
            isOneToOne: false
            referencedRelation: "wl_mirror_target"
            referencedColumns: ["location_parking_type_id"]
          },
          {
            foreignKeyName: "pricing_mirror_run_location_parking_type_id_fkey"
            columns: ["location_parking_type_id"]
            isOneToOne: false
            referencedRelation: "wl_reconcile_target"
            referencedColumns: ["location_parking_type_id"]
          },
        ]
      }
      pricing_rule: {
        Row: {
          advance_booking_minutes: number | null
          created_at: string
          fractional_day_policy: string
          fractional_day_tolerance: number | null
          hourly_daily_rate: number | null
          hourly_fraction_rate: number | null
          hourly_hours_per_day: number | null
          hourly_initial_rate: number | null
          hourly_one_hour_rate: number | null
          id: string
          incremental_base: number | null
          incremental_multiplier: number | null
          incremental_one_day_price: number | null
          incremental_two_days_price: number | null
          location_parking_type_id: string
          mirror_error: string | null
          mirror_sampled_at: string | null
          mirror_source: string | null
          mirror_status: string
          mirror_verified_at: string | null
          monthly_daily_rate: number | null
          monthly_fixed_price: number | null
          old_price_multiplier: number | null
          old_price_strategy: string
          operating_hours: Json | null
          strategy: string
          surcharge_multiplier: number | null
          surcharge_source_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          advance_booking_minutes?: number | null
          created_at?: string
          fractional_day_policy?: string
          fractional_day_tolerance?: number | null
          hourly_daily_rate?: number | null
          hourly_fraction_rate?: number | null
          hourly_hours_per_day?: number | null
          hourly_initial_rate?: number | null
          hourly_one_hour_rate?: number | null
          id?: string
          incremental_base?: number | null
          incremental_multiplier?: number | null
          incremental_one_day_price?: number | null
          incremental_two_days_price?: number | null
          location_parking_type_id: string
          mirror_error?: string | null
          mirror_sampled_at?: string | null
          mirror_source?: string | null
          mirror_status?: string
          mirror_verified_at?: string | null
          monthly_daily_rate?: number | null
          monthly_fixed_price?: number | null
          old_price_multiplier?: number | null
          old_price_strategy?: string
          operating_hours?: Json | null
          strategy: string
          surcharge_multiplier?: number | null
          surcharge_source_id?: string | null
          updated_at?: string
        }
        Update: {
          advance_booking_minutes?: number | null
          created_at?: string
          fractional_day_policy?: string
          fractional_day_tolerance?: number | null
          hourly_daily_rate?: number | null
          hourly_fraction_rate?: number | null
          hourly_hours_per_day?: number | null
          hourly_initial_rate?: number | null
          hourly_one_hour_rate?: number | null
          id?: string
          incremental_base?: number | null
          incremental_multiplier?: number | null
          incremental_one_day_price?: number | null
          incremental_two_days_price?: number | null
          location_parking_type_id?: string
          mirror_error?: string | null
          mirror_sampled_at?: string | null
          mirror_source?: string | null
          mirror_status?: string
          mirror_verified_at?: string | null
          monthly_daily_rate?: number | null
          monthly_fixed_price?: number | null
          old_price_multiplier?: number | null
          old_price_strategy?: string
          operating_hours?: Json | null
          strategy?: string
          surcharge_multiplier?: number | null
          surcharge_source_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pricing_rule_location_parking_type_id_fkey"
            columns: ["location_parking_type_id"]
            isOneToOne: true
            referencedRelation: "location_parking_type"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_rule_location_parking_type_id_fkey"
            columns: ["location_parking_type_id"]
            isOneToOne: true
            referencedRelation: "wl_mirror_target"
            referencedColumns: ["location_parking_type_id"]
          },
          {
            foreignKeyName: "pricing_rule_location_parking_type_id_fkey"
            columns: ["location_parking_type_id"]
            isOneToOne: true
            referencedRelation: "wl_reconcile_target"
            referencedColumns: ["location_parking_type_id"]
          },
          {
            foreignKeyName: "pricing_rule_surcharge_source_id_fkey"
            columns: ["surcharge_source_id"]
            isOneToOne: false
            referencedRelation: "location_parking_type"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_rule_surcharge_source_id_fkey"
            columns: ["surcharge_source_id"]
            isOneToOne: false
            referencedRelation: "wl_mirror_target"
            referencedColumns: ["location_parking_type_id"]
          },
          {
            foreignKeyName: "pricing_rule_surcharge_source_id_fkey"
            columns: ["surcharge_source_id"]
            isOneToOne: false
            referencedRelation: "wl_reconcile_target"
            referencedColumns: ["location_parking_type_id"]
          },
        ]
      }
      pricing_schedule: {
        Row: {
          applied_at: string | null
          base_price: number | null
          canceled_at: string | null
          canceled_by: string | null
          company_id: string
          created_at: string
          created_by: string | null
          effective_at: string
          effective_date: string
          error: string | null
          id: string
          location_parking_type_id: string
          minimum_stay_days: number | null
          old_tiers: Json | null
          replaced: Json | null
          rule: NonNullable<Json>
          status: string
          tiers: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          applied_at?: string | null
          base_price?: number | null
          canceled_at?: string | null
          canceled_by?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          effective_at: string
          effective_date: string
          error?: string | null
          id?: string
          location_parking_type_id: string
          minimum_stay_days?: number | null
          old_tiers?: Json | null
          replaced?: Json | null
          rule: NonNullable<Json>
          status?: string
          tiers?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          applied_at?: string | null
          base_price?: number | null
          canceled_at?: string | null
          canceled_by?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          effective_at?: string
          effective_date?: string
          error?: string | null
          id?: string
          location_parking_type_id?: string
          minimum_stay_days?: number | null
          old_tiers?: Json | null
          replaced?: Json | null
          rule?: NonNullable<Json>
          status?: string
          tiers?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pricing_schedule_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_schedule_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "pricing_schedule_location_parking_type_id_fkey"
            columns: ["location_parking_type_id"]
            isOneToOne: false
            referencedRelation: "location_parking_type"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_schedule_location_parking_type_id_fkey"
            columns: ["location_parking_type_id"]
            isOneToOne: false
            referencedRelation: "wl_mirror_target"
            referencedColumns: ["location_parking_type_id"]
          },
          {
            foreignKeyName: "pricing_schedule_location_parking_type_id_fkey"
            columns: ["location_parking_type_id"]
            isOneToOne: false
            referencedRelation: "wl_reconcile_target"
            referencedColumns: ["location_parking_type_id"]
          },
        ]
      }
      pricing_tier: {
        Row: {
          from_day: number
          id: string
          is_old_price: boolean
          pricing_rule_id: string
          to_day: number | null
          total_price: number | null
          unit_price: number | null
        }
        ComputedFields: never
        Insert: {
          from_day: number
          id?: string
          is_old_price?: boolean
          pricing_rule_id: string
          to_day?: number | null
          total_price?: number | null
          unit_price?: number | null
        }
        Update: {
          from_day?: number
          id?: string
          is_old_price?: boolean
          pricing_rule_id?: string
          to_day?: number | null
          total_price?: number | null
          unit_price?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "pricing_tier_pricing_rule_id_fkey"
            columns: ["pricing_rule_id"]
            isOneToOne: false
            referencedRelation: "pricing_rule"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_company: {
        Row: {
          company_id: string
          created_at: string
          profile_id: string
          role: Database["public"]["Enums"]["company_role"]
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          profile_id: string
          role?: Database["public"]["Enums"]["company_role"]
        }
        Update: {
          company_id?: string
          created_at?: string
          profile_id?: string
          role?: Database["public"]["Enums"]["company_role"]
        }
        Relationships: [
          {
            foreignKeyName: "profile_company_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_company_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "profile_company_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_saved: {
        Row: {
          created_at: string
          location_parking_type_id: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          location_parking_type_id: string
          profile_id: string
        }
        Update: {
          created_at?: string
          location_parking_type_id?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_saved_location_parking_type_id_fkey"
            columns: ["location_parking_type_id"]
            isOneToOne: false
            referencedRelation: "location_parking_type"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_saved_location_parking_type_id_fkey"
            columns: ["location_parking_type_id"]
            isOneToOne: false
            referencedRelation: "wl_mirror_target"
            referencedColumns: ["location_parking_type_id"]
          },
          {
            foreignKeyName: "profile_saved_location_parking_type_id_fkey"
            columns: ["location_parking_type_id"]
            isOneToOne: false
            referencedRelation: "wl_reconcile_target"
            referencedColumns: ["location_parking_type_id"]
          },
          {
            foreignKeyName: "profile_saved_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          birth_date: string | null
          created_at: string
          deleted_at: string | null
          first_name: string | null
          full_name: string | null
          id: string
          last_login_at: string | null
          last_login_channel: string | null
          last_name: string | null
          preferences: NonNullable<Json>
          role: Database["public"]["Enums"]["user_role"]
          tax_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          birth_date?: string | null
          created_at?: string
          deleted_at?: string | null
          first_name?: string | null
          full_name?: never
          id: string
          last_login_at?: string | null
          last_login_channel?: string | null
          last_name?: string | null
          preferences?: NonNullable<Json>
          role?: Database["public"]["Enums"]["user_role"]
          tax_id?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          birth_date?: string | null
          created_at?: string
          deleted_at?: string | null
          first_name?: string | null
          full_name?: never
          id?: string
          last_login_at?: string | null
          last_login_channel?: string | null
          last_name?: string | null
          preferences?: NonNullable<Json>
          role?: Database["public"]["Enums"]["user_role"]
          tax_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      prospect_location: {
        Row: {
          address: string | null
          amenities: NonNullable<Json>
          converted_at: string | null
          converted_location_id: string | null
          created_at: string
          data_source: string
          description: string | null
          destination_id: string
          geog: unknown
          google_maps_url: string | null
          google_place_id: string | null
          google_place_lookup_at: string | null
          id: string
          is_published: boolean
          last_reviewed_at: string | null
          latitude: number
          longitude: number
          name: string
          notified_owner_at: string | null
          phone: string | null
          public_name: string | null
          public_slug: string | null
          research_source: string | null
          research_source_type: string
          researched_at: string | null
          researched_biweekly_brl: number | null
          researched_daily_brl: number | null
          researched_monthly_brl: number | null
          researched_weekly_brl: number | null
          slug: string
          updated_at: string
          prospect_public_path: string | null
        }
        ComputedFields: "prospect_public_path"
        Insert: {
          address?: string | null
          amenities?: NonNullable<Json>
          converted_at?: string | null
          converted_location_id?: string | null
          created_at?: string
          data_source?: string
          description?: string | null
          destination_id: string
          geog?: never
          google_maps_url?: string | null
          google_place_id?: string | null
          google_place_lookup_at?: string | null
          id?: string
          is_published?: boolean
          last_reviewed_at?: string | null
          latitude: number
          longitude: number
          name: string
          notified_owner_at?: string | null
          phone?: string | null
          public_name?: string | null
          public_slug?: string | null
          research_source?: string | null
          research_source_type?: string
          researched_at?: string | null
          researched_biweekly_brl?: number | null
          researched_daily_brl?: number | null
          researched_monthly_brl?: number | null
          researched_weekly_brl?: number | null
          slug: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          amenities?: NonNullable<Json>
          converted_at?: string | null
          converted_location_id?: string | null
          created_at?: string
          data_source?: string
          description?: string | null
          destination_id?: string
          geog?: never
          google_maps_url?: string | null
          google_place_id?: string | null
          google_place_lookup_at?: string | null
          id?: string
          is_published?: boolean
          last_reviewed_at?: string | null
          latitude?: number
          longitude?: number
          name?: string
          notified_owner_at?: string | null
          phone?: string | null
          public_name?: string | null
          public_slug?: string | null
          research_source?: string | null
          research_source_type?: string
          researched_at?: string | null
          researched_biweekly_brl?: number | null
          researched_daily_brl?: number | null
          researched_monthly_brl?: number | null
          researched_weekly_brl?: number | null
          slug?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "prospect_location_converted_location_id_fkey"
            columns: ["converted_location_id"]
            isOneToOne: false
            referencedRelation: "location"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prospect_location_converted_location_id_fkey"
            columns: ["converted_location_id"]
            isOneToOne: false
            referencedRelation: "location_point_proximity"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "prospect_location_converted_location_id_fkey"
            columns: ["converted_location_id"]
            isOneToOne: false
            referencedRelation: "location_proximity"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "prospect_location_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "destination"
            referencedColumns: ["id"]
          },
        ]
      }
      prospect_price_research: {
        Row: {
          biweekly_brl: number | null
          confidence: number | null
          created_at: string
          currency: string | null
          daily_brl: number | null
          decided_at: string | null
          decided_by: string | null
          decision_note: string | null
          evidence: string | null
          failure_kind: string | null
          fetched_at: string | null
          id: string
          min_stay_days: number | null
          model: string | null
          monthly_brl: number | null
          notes: string | null
          previous: Json | null
          prospect_location_id: string
          published_by: string | null
          reverted_at: string | null
          reverted_by: string | null
          review_reason: string | null
          source_type: string | null
          source_url: string | null
          status: string
          vehicle_type: string | null
          weekly_brl: number | null
        }
        ComputedFields: never
        Insert: {
          biweekly_brl?: number | null
          confidence?: number | null
          created_at?: string
          currency?: string | null
          daily_brl?: number | null
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          evidence?: string | null
          failure_kind?: string | null
          fetched_at?: string | null
          id?: string
          min_stay_days?: number | null
          model?: string | null
          monthly_brl?: number | null
          notes?: string | null
          previous?: Json | null
          prospect_location_id: string
          published_by?: string | null
          reverted_at?: string | null
          reverted_by?: string | null
          review_reason?: string | null
          source_type?: string | null
          source_url?: string | null
          status?: string
          vehicle_type?: string | null
          weekly_brl?: number | null
        }
        Update: {
          biweekly_brl?: number | null
          confidence?: number | null
          created_at?: string
          currency?: string | null
          daily_brl?: number | null
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          evidence?: string | null
          failure_kind?: string | null
          fetched_at?: string | null
          id?: string
          min_stay_days?: number | null
          model?: string | null
          monthly_brl?: number | null
          notes?: string | null
          previous?: Json | null
          prospect_location_id?: string
          published_by?: string | null
          reverted_at?: string | null
          reverted_by?: string | null
          review_reason?: string | null
          source_type?: string | null
          source_url?: string | null
          status?: string
          vehicle_type?: string | null
          weekly_brl?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "prospect_price_research_prospect_location_id_fkey"
            columns: ["prospect_location_id"]
            isOneToOne: false
            referencedRelation: "prospect_location"
            referencedColumns: ["id"]
          },
        ]
      }
      referral: {
        Row: {
          code: string
          created_at: string
          id: string
          qualified_at: string | null
          qualifying_booking_id: string | null
          referred_coupon_id: string | null
          referred_email: string | null
          referred_profile_id: string | null
          referrer_profile_id: string
          reward_amount: number
          reward_coupon_id: string | null
          rewarded_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          qualified_at?: string | null
          qualifying_booking_id?: string | null
          referred_coupon_id?: string | null
          referred_email?: string | null
          referred_profile_id?: string | null
          referrer_profile_id: string
          reward_amount?: number
          reward_coupon_id?: string | null
          rewarded_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          qualified_at?: string | null
          qualifying_booking_id?: string | null
          referred_coupon_id?: string | null
          referred_email?: string | null
          referred_profile_id?: string | null
          referrer_profile_id?: string
          reward_amount?: number
          reward_coupon_id?: string | null
          rewarded_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_code_fkey"
            columns: ["code"]
            isOneToOne: false
            referencedRelation: "referral_code"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "referral_qualifying_booking_id_fkey"
            columns: ["qualifying_booking_id"]
            isOneToOne: false
            referencedRelation: "booking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_qualifying_booking_id_fkey"
            columns: ["qualifying_booking_id"]
            isOneToOne: false
            referencedRelation: "marketing_booking_fact"
            referencedColumns: ["booking_id"]
          },
          {
            foreignKeyName: "referral_referred_coupon_id_fkey"
            columns: ["referred_coupon_id"]
            isOneToOne: false
            referencedRelation: "coupon"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_referred_profile_id_fkey"
            columns: ["referred_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_referrer_profile_id_fkey"
            columns: ["referrer_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_reward_coupon_id_fkey"
            columns: ["reward_coupon_id"]
            isOneToOne: false
            referencedRelation: "coupon"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_code: {
        Row: {
          code: string
          created_at: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          profile_id: string
        }
        Update: {
          code?: string
          created_at?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_code_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      review: {
        Row: {
          booking_id: string
          comment: string | null
          created_at: string
          id: string
          is_published: boolean
          location_id: string
          owner_response: string | null
          owner_response_at: string | null
          profile_id: string
          rating: number
          rating_access: number | null
          rating_cleanliness: number | null
          rating_service: number | null
          rating_value: number | null
          stay_check_in: string | null
          stay_check_out: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          comment?: string | null
          created_at?: string
          id?: string
          is_published?: boolean
          location_id: string
          owner_response?: string | null
          owner_response_at?: string | null
          profile_id: string
          rating: number
          rating_access?: number | null
          rating_cleanliness?: number | null
          rating_service?: number | null
          rating_value?: number | null
          stay_check_in?: string | null
          stay_check_out?: string | null
          updated_at?: string
        }
        Update: {
          booking_id?: string
          comment?: string | null
          created_at?: string
          id?: string
          is_published?: boolean
          location_id?: string
          owner_response?: string | null
          owner_response_at?: string | null
          profile_id?: string
          rating?: number
          rating_access?: number | null
          rating_cleanliness?: number | null
          rating_service?: number | null
          rating_value?: number | null
          stay_check_in?: string | null
          stay_check_out?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "booking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "review_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "marketing_booking_fact"
            referencedColumns: ["booking_id"]
          },
          {
            foreignKeyName: "review_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "review_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_point_proximity"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "review_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_proximity"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "review_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      site_rebuild_request: {
        Row: {
          dispatch_id: string | null
          dispatched_at: string | null
          id: string
          net_request_id: number | null
          op: string
          requested_at: string
          source_table: string
        }
        ComputedFields: never
        Insert: {
          dispatch_id?: string | null
          dispatched_at?: string | null
          id?: string
          net_request_id?: number | null
          op: string
          requested_at?: string
          source_table: string
        }
        Update: {
          dispatch_id?: string | null
          dispatched_at?: string | null
          id?: string
          net_request_id?: number | null
          op?: string
          requested_at?: string
          source_table?: string
        }
        Relationships: []
      }
      social_post: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          attempts: number
          blog_post_id: string | null
          caption: string
          created_at: string
          cta_url: string | null
          cut_number: number | null
          deleted_at: string | null
          destination_id: string | null
          draft_key: string
          id: string
          ig_container_id: string | null
          ig_media_id: string | null
          ig_permalink: string | null
          keyphrase: string | null
          kind: Database["public"]["Enums"]["social_post_kind"]
          last_error: string | null
          placements: string[]
          price_date: string | null
          published_at: string | null
          scheduled_at: string
          slides: NonNullable<Json>
          status: Database["public"]["Enums"]["social_post_status"]
          story_claimed_at: string | null
          story_error: string | null
          story_items: NonNullable<Json>
          story_published_at: string | null
          story_slides: NonNullable<Json>
          story_status: string | null
          updated_at: string
          validation: NonNullable<Json>
          video: Json | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          attempts?: number
          blog_post_id?: string | null
          caption: string
          created_at?: string
          cta_url?: string | null
          cut_number?: number | null
          deleted_at?: string | null
          destination_id?: string | null
          draft_key: string
          id?: string
          ig_container_id?: string | null
          ig_media_id?: string | null
          ig_permalink?: string | null
          keyphrase?: string | null
          kind: Database["public"]["Enums"]["social_post_kind"]
          last_error?: string | null
          placements?: string[]
          price_date?: string | null
          published_at?: string | null
          scheduled_at: string
          slides: NonNullable<Json>
          status?: Database["public"]["Enums"]["social_post_status"]
          story_claimed_at?: string | null
          story_error?: string | null
          story_items?: NonNullable<Json>
          story_published_at?: string | null
          story_slides?: NonNullable<Json>
          story_status?: string | null
          updated_at?: string
          validation?: NonNullable<Json>
          video?: Json | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          attempts?: number
          blog_post_id?: string | null
          caption?: string
          created_at?: string
          cta_url?: string | null
          cut_number?: number | null
          deleted_at?: string | null
          destination_id?: string | null
          draft_key?: string
          id?: string
          ig_container_id?: string | null
          ig_media_id?: string | null
          ig_permalink?: string | null
          keyphrase?: string | null
          kind?: Database["public"]["Enums"]["social_post_kind"]
          last_error?: string | null
          placements?: string[]
          price_date?: string | null
          published_at?: string | null
          scheduled_at?: string
          slides?: NonNullable<Json>
          status?: Database["public"]["Enums"]["social_post_status"]
          story_claimed_at?: string | null
          story_error?: string | null
          story_items?: NonNullable<Json>
          story_published_at?: string | null
          story_slides?: NonNullable<Json>
          story_status?: string | null
          updated_at?: string
          validation?: NonNullable<Json>
          video?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "social_post_blog_post_id_fkey"
            columns: ["blog_post_id"]
            isOneToOne: false
            referencedRelation: "blog_post"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_post_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "destination"
            referencedColumns: ["id"]
          },
        ]
      }
      social_post_event: {
        Row: {
          actor: string | null
          created_at: string
          http_status: number | null
          id: string
          kind: string
          note: string | null
          request: Json | null
          response: Json | null
          social_post_id: string
        }
        ComputedFields: never
        Insert: {
          actor?: string | null
          created_at?: string
          http_status?: number | null
          id?: string
          kind: string
          note?: string | null
          request?: Json | null
          response?: Json | null
          social_post_id: string
        }
        Update: {
          actor?: string | null
          created_at?: string
          http_status?: number | null
          id?: string
          kind?: string
          note?: string | null
          request?: Json | null
          response?: Json | null
          social_post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_post_event_social_post_id_fkey"
            columns: ["social_post_id"]
            isOneToOne: false
            referencedRelation: "social_post"
            referencedColumns: ["id"]
          },
        ]
      }
      support_ticket: {
        Row: {
          booking_id: string
          closed_at: string | null
          closed_by: string | null
          code: string
          created_at: string
          email: string | null
          id: string
          kind: string
          message: string
          notified_at: string | null
          phone: string | null
          profile_id: string
          status: string
          thread_id: string | null
          updated_at: string
          whatsapp_sent: boolean
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          closed_at?: string | null
          closed_by?: string | null
          code?: string
          created_at?: string
          email?: string | null
          id?: string
          kind: string
          message: string
          notified_at?: string | null
          phone?: string | null
          profile_id: string
          status?: string
          thread_id?: string | null
          updated_at?: string
          whatsapp_sent?: boolean
        }
        Update: {
          booking_id?: string
          closed_at?: string | null
          closed_by?: string | null
          code?: string
          created_at?: string
          email?: string | null
          id?: string
          kind?: string
          message?: string
          notified_at?: string | null
          phone?: string | null
          profile_id?: string
          status?: string
          thread_id?: string | null
          updated_at?: string
          whatsapp_sent?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "support_ticket_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "booking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_ticket_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "marketing_booking_fact"
            referencedColumns: ["booking_id"]
          },
          {
            foreignKeyName: "support_ticket_closed_by_fkey"
            columns: ["closed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_ticket_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      team_assist_session: {
        Row: {
          booking_codes: string[]
          created_at: string
          expires_at: string
          id: string
          profile_id: string
          thread_id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          booking_codes?: string[]
          created_at?: string
          expires_at: string
          id?: string
          profile_id: string
          thread_id: string
          token_hash: string
        }
        Update: {
          booking_codes?: string[]
          created_at?: string
          expires_at?: string
          id?: string
          profile_id?: string
          thread_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_assist_session_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      team_assistant_action: {
        Row: {
          booking_id: string | null
          created_at: string
          decided_at: string | null
          effect_cents: number | null
          error: string | null
          expires_at: string
          id: string
          kind: string
          params: NonNullable<Json>
          profile_id: string
          result: Json | null
          status: string
          summary: string
          thread_id: string
        }
        ComputedFields: never
        Insert: {
          booking_id?: string | null
          created_at?: string
          decided_at?: string | null
          effect_cents?: number | null
          error?: string | null
          expires_at?: string
          id?: string
          kind: string
          params?: NonNullable<Json>
          profile_id: string
          result?: Json | null
          status?: string
          summary: string
          thread_id: string
        }
        Update: {
          booking_id?: string | null
          created_at?: string
          decided_at?: string | null
          effect_cents?: number | null
          error?: string | null
          expires_at?: string
          id?: string
          kind?: string
          params?: NonNullable<Json>
          profile_id?: string
          result?: Json | null
          status?: string
          summary?: string
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_assistant_action_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "booking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_assistant_action_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "marketing_booking_fact"
            referencedColumns: ["booking_id"]
          },
          {
            foreignKeyName: "team_assistant_action_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      team_assistant_message: {
        Row: {
          action_ids: string[]
          content: string
          conversation_id: string
          created_at: string
          error: string | null
          id: string
          profile_id: string
          role: string
          thread_id: string
          used_tools: string[]
        }
        ComputedFields: never
        Insert: {
          action_ids?: string[]
          content: string
          conversation_id: string
          created_at?: string
          error?: string | null
          id?: string
          profile_id: string
          role: string
          thread_id: string
          used_tools?: string[]
        }
        Update: {
          action_ids?: string[]
          content?: string
          conversation_id?: string
          created_at?: string
          error?: string | null
          id?: string
          profile_id?: string
          role?: string
          thread_id?: string
          used_tools?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "team_assistant_message_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      team_digest_log: {
        Row: {
          created_at: string
          digest_date: string
          recipients: number
          sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          digest_date: string
          recipients?: number
          sent_at?: string | null
        }
        Update: {
          created_at?: string
          digest_date?: string
          recipients?: number
          sent_at?: string | null
        }
        Relationships: []
      }
      terms_acceptance: {
        Row: {
          accepted_at: string
          booking_id: string
          document_version_id: string
          id: string
          ip: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          booking_id: string
          document_version_id: string
          id?: string
          ip?: string | null
        }
        Update: {
          accepted_at?: string
          booking_id?: string
          document_version_id?: string
          id?: string
          ip?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "terms_acceptance_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "booking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "terms_acceptance_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "marketing_booking_fact"
            referencedColumns: ["booking_id"]
          },
          {
            foreignKeyName: "terms_acceptance_document_version_id_fkey"
            columns: ["document_version_id"]
            isOneToOne: false
            referencedRelation: "legal_document_version"
            referencedColumns: ["id"]
          },
        ]
      }
      tester_user: {
        Row: {
          created_at: string
          created_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          user_id?: string
        }
        Relationships: []
      }
      vehicle: {
        Row: {
          color: string | null
          created_at: string
          deleted_at: string | null
          id: string
          is_default: boolean
          license_plate: string
          model: string | null
          plate_normalized: string | null
          profile_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          is_default?: boolean
          license_plate: string
          model?: string | null
          plate_normalized?: never
          profile_id: string
          updated_at?: string
        }
        Update: {
          color?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          is_default?: boolean
          license_plate?: string
          model?: string | null
          plate_normalized?: never
          profile_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "vehicle_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet_ledger: {
        Row: {
          amount_cents: number
          booking_id: string | null
          created_at: string
          expires_at: string | null
          id: string
          kind: string
          note: string | null
          profile_id: string
          referral_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          booking_id?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          kind: string
          note?: string | null
          profile_id: string
          referral_id?: string | null
        }
        Update: {
          amount_cents?: number
          booking_id?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          kind?: string
          note?: string | null
          profile_id?: string
          referral_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "wallet_ledger_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "booking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_ledger_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "marketing_booking_fact"
            referencedColumns: ["booking_id"]
          },
          {
            foreignKeyName: "wallet_ledger_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_ledger_referral_id_fkey"
            columns: ["referral_id"]
            isOneToOne: false
            referencedRelation: "referral"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_template: {
        Row: {
          category: string | null
          components: NonNullable<Json>
          created_at: string
          created_by: string | null
          deleted_at: string | null
          hub_form: Json | null
          id: string
          language: string
          last_synced_at: string | null
          meta_id: string | null
          name: string
          origin: string
          parameter_format: string | null
          previous_category: string | null
          quality_score: string | null
          rejected_reason: string | null
          requested_category: string | null
          status: string
          sub_category: string | null
          submitted_at: string | null
          updated_at: string
          variables: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          components?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          hub_form?: Json | null
          id?: string
          language?: string
          last_synced_at?: string | null
          meta_id?: string | null
          name: string
          origin?: string
          parameter_format?: string | null
          previous_category?: string | null
          quality_score?: string | null
          rejected_reason?: string | null
          requested_category?: string | null
          status: string
          sub_category?: string | null
          submitted_at?: string | null
          updated_at?: string
          variables?: NonNullable<Json>
        }
        Update: {
          category?: string | null
          components?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          hub_form?: Json | null
          id?: string
          language?: string
          last_synced_at?: string | null
          meta_id?: string | null
          name?: string
          origin?: string
          parameter_format?: string | null
          previous_category?: string | null
          quality_score?: string | null
          rejected_reason?: string | null
          requested_category?: string | null
          status?: string
          sub_category?: string | null
          submitted_at?: string | null
          updated_at?: string
          variables?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_template_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_template_event: {
        Row: {
          actor_label: string | null
          created_at: string
          de: string | null
          id: string
          kind: string
          motivo: string | null
          para: string | null
          template_id: string
          via: string
        }
        ComputedFields: never
        Insert: {
          actor_label?: string | null
          created_at?: string
          de?: string | null
          id?: string
          kind: string
          motivo?: string | null
          para?: string | null
          template_id: string
          via: string
        }
        Update: {
          actor_label?: string | null
          created_at?: string
          de?: string | null
          id?: string
          kind?: string
          motivo?: string | null
          para?: string | null
          template_id?: string
          via?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_template_event_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_template"
            referencedColumns: ["id"]
          },
        ]
      }
      wl_booking: {
        Row: {
          attendance_marked_at: string | null
          attendance_status: string | null
          category_slug: string | null
          check_in_at: string | null
          check_out_at: string | null
          company_id: string
          created_at: string
          customer_email: string | null
          customer_name: string | null
          customer_phone: string | null
          duplicate_of_wl_order_id: number | null
          external_id: string | null
          gateway_transaction_id: string | null
          has_pcd: boolean
          id: string
          is_affiliated: boolean
          is_duplicate: boolean
          items: NonNullable<Json>
          license_plate: string | null
          location_id: string | null
          location_parking_type_id: string | null
          origin: string | null
          paid_total_cents: number | null
          passenger_count: number | null
          payment_method_code: string | null
          payment_method_name: string | null
          product_slug: string | null
          status: string
          synced_at: string
          total_cents: number | null
          updated_at: string
          utm: NonNullable<Json>
          vehicle: NonNullable<Json>
          voucher_url: string | null
          wl_created_at: string | null
          wl_order_id: number
          wl_order_number: string
          wl_status: string | null
          wl_updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          attendance_marked_at?: string | null
          attendance_status?: string | null
          category_slug?: string | null
          check_in_at?: string | null
          check_out_at?: string | null
          company_id: string
          created_at?: string
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          duplicate_of_wl_order_id?: number | null
          external_id?: string | null
          gateway_transaction_id?: string | null
          has_pcd?: boolean
          id?: string
          is_affiliated?: boolean
          is_duplicate?: boolean
          items?: NonNullable<Json>
          license_plate?: string | null
          location_id?: string | null
          location_parking_type_id?: string | null
          origin?: string | null
          paid_total_cents?: number | null
          passenger_count?: number | null
          payment_method_code?: string | null
          payment_method_name?: string | null
          product_slug?: string | null
          status: string
          synced_at?: string
          total_cents?: number | null
          updated_at?: string
          utm?: NonNullable<Json>
          vehicle?: NonNullable<Json>
          voucher_url?: string | null
          wl_created_at?: string | null
          wl_order_id: number
          wl_order_number: string
          wl_status?: string | null
          wl_updated_at?: string | null
        }
        Update: {
          attendance_marked_at?: string | null
          attendance_status?: string | null
          category_slug?: string | null
          check_in_at?: string | null
          check_out_at?: string | null
          company_id?: string
          created_at?: string
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          duplicate_of_wl_order_id?: number | null
          external_id?: string | null
          gateway_transaction_id?: string | null
          has_pcd?: boolean
          id?: string
          is_affiliated?: boolean
          is_duplicate?: boolean
          items?: NonNullable<Json>
          license_plate?: string | null
          location_id?: string | null
          location_parking_type_id?: string | null
          origin?: string | null
          paid_total_cents?: number | null
          passenger_count?: number | null
          payment_method_code?: string | null
          payment_method_name?: string | null
          product_slug?: string | null
          status?: string
          synced_at?: string
          total_cents?: number | null
          updated_at?: string
          utm?: NonNullable<Json>
          vehicle?: NonNullable<Json>
          voucher_url?: string | null
          wl_created_at?: string | null
          wl_order_id?: number
          wl_order_number?: string
          wl_status?: string | null
          wl_updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "wl_booking_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wl_booking_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "wl_booking_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wl_booking_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_point_proximity"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "wl_booking_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_proximity"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "wl_booking_location_parking_type_id_fkey"
            columns: ["location_parking_type_id"]
            isOneToOne: false
            referencedRelation: "location_parking_type"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wl_booking_location_parking_type_id_fkey"
            columns: ["location_parking_type_id"]
            isOneToOne: false
            referencedRelation: "wl_mirror_target"
            referencedColumns: ["location_parking_type_id"]
          },
          {
            foreignKeyName: "wl_booking_location_parking_type_id_fkey"
            columns: ["location_parking_type_id"]
            isOneToOne: false
            referencedRelation: "wl_reconcile_target"
            referencedColumns: ["location_parking_type_id"]
          },
        ]
      }
      wl_booking_action_log: {
        Row: {
          action: string
          company_id: string
          created_at: string
          http_status: number | null
          id: string
          message: string | null
          request: NonNullable<Json>
          requested_by: string | null
          result: string
          result_code: string | null
          wl_booking_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          company_id: string
          created_at?: string
          http_status?: number | null
          id?: string
          message?: string | null
          request?: NonNullable<Json>
          requested_by?: string | null
          result: string
          result_code?: string | null
          wl_booking_id: string
        }
        Update: {
          action?: string
          company_id?: string
          created_at?: string
          http_status?: number | null
          id?: string
          message?: string | null
          request?: NonNullable<Json>
          requested_by?: string | null
          result?: string
          result_code?: string | null
          wl_booking_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wl_booking_action_log_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wl_booking_action_log_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "wl_booking_action_log_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wl_booking_action_log_wl_booking_id_fkey"
            columns: ["wl_booking_id"]
            isOneToOne: false
            referencedRelation: "wl_booking"
            referencedColumns: ["id"]
          },
        ]
      }
      wl_booking_event: {
        Row: {
          actor: string | null
          company_id: string
          created_at: string
          data: NonNullable<Json>
          id: string
          kind: string
          note: string | null
          occurred_at: string | null
          wl_booking_id: string
          wl_event_id: number
        }
        ComputedFields: never
        Insert: {
          actor?: string | null
          company_id: string
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          kind: string
          note?: string | null
          occurred_at?: string | null
          wl_booking_id: string
          wl_event_id: number
        }
        Update: {
          actor?: string | null
          company_id?: string
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          kind?: string
          note?: string | null
          occurred_at?: string | null
          wl_booking_id?: string
          wl_event_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "wl_booking_event_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wl_booking_event_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "wl_booking_event_wl_booking_id_fkey"
            columns: ["wl_booking_id"]
            isOneToOne: false
            referencedRelation: "wl_booking"
            referencedColumns: ["id"]
          },
        ]
      }
      wl_booking_sync_state: {
        Row: {
          company_id: string
          cursor_after_id: number
          cursor_updated_since: string
          imported_total: number
          last_error: string | null
          last_error_at: string | null
          last_ok_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          cursor_after_id?: number
          cursor_updated_since?: string
          imported_total?: number
          last_error?: string | null
          last_error_at?: string | null
          last_ok_at?: string | null
          updated_at?: string
        }
        Update: {
          company_id?: string
          cursor_after_id?: number
          cursor_updated_since?: string
          imported_total?: number
          last_error?: string | null
          last_error_at?: string | null
          last_ok_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wl_booking_sync_state_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wl_booking_sync_state_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
        ]
      }
      wl_delivery: {
        Row: {
          attempts: number
          company_id: string
          created_at: string
          delivered_at: string | null
          event_id: string
          id: string
          last_error: string | null
          last_status: number | null
          max_attempts: number
          next_attempt_at: string
          operation: string
          payload: NonNullable<Json>
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          company_id: string
          created_at?: string
          delivered_at?: string | null
          event_id: string
          id?: string
          last_error?: string | null
          last_status?: number | null
          max_attempts?: number
          next_attempt_at?: string
          operation: string
          payload: NonNullable<Json>
          status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          company_id?: string
          created_at?: string
          delivered_at?: string | null
          event_id?: string
          id?: string
          last_error?: string | null
          last_status?: number | null
          max_attempts?: number
          next_attempt_at?: string
          operation?: string
          payload?: NonNullable<Json>
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wl_delivery_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wl_delivery_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
        ]
      }
      wl_reconcile_log: {
        Row: {
          company_id: string | null
          created_at: string
          date: string
          id: string
          location_parking_type_id: string | null
          new_external: number | null
          old_external: number | null
        }
        ComputedFields: never
        Insert: {
          company_id?: string | null
          created_at?: string
          date: string
          id?: string
          location_parking_type_id?: string | null
          new_external?: number | null
          old_external?: number | null
        }
        Update: {
          company_id?: string | null
          created_at?: string
          date?: string
          id?: string
          location_parking_type_id?: string | null
          new_external?: number | null
          old_external?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "wl_reconcile_log_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wl_reconcile_log_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "wl_reconcile_log_location_parking_type_id_fkey"
            columns: ["location_parking_type_id"]
            isOneToOne: false
            referencedRelation: "location_parking_type"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wl_reconcile_log_location_parking_type_id_fkey"
            columns: ["location_parking_type_id"]
            isOneToOne: false
            referencedRelation: "wl_mirror_target"
            referencedColumns: ["location_parking_type_id"]
          },
          {
            foreignKeyName: "wl_reconcile_log_location_parking_type_id_fkey"
            columns: ["location_parking_type_id"]
            isOneToOne: false
            referencedRelation: "wl_reconcile_target"
            referencedColumns: ["location_parking_type_id"]
          },
        ]
      }
      wl_sync_state: {
        Row: {
          location_parking_type_id: string
          reconcile_error: string | null
          reconcile_error_at: string | null
          reconciled_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          location_parking_type_id: string
          reconcile_error?: string | null
          reconcile_error_at?: string | null
          reconciled_at?: string | null
          updated_at?: string
        }
        Update: {
          location_parking_type_id?: string
          reconcile_error?: string | null
          reconcile_error_at?: string | null
          reconciled_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wl_sync_state_location_parking_type_id_fkey"
            columns: ["location_parking_type_id"]
            isOneToOne: true
            referencedRelation: "location_parking_type"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wl_sync_state_location_parking_type_id_fkey"
            columns: ["location_parking_type_id"]
            isOneToOne: true
            referencedRelation: "wl_mirror_target"
            referencedColumns: ["location_parking_type_id"]
          },
          {
            foreignKeyName: "wl_sync_state_location_parking_type_id_fkey"
            columns: ["location_parking_type_id"]
            isOneToOne: true
            referencedRelation: "wl_reconcile_target"
            referencedColumns: ["location_parking_type_id"]
          },
        ]
      }
      wps_delivery: {
        Row: {
          attempts: number
          company_id: string
          created_at: string
          delivered_at: string | null
          event_id: string
          id: string
          last_error: string | null
          last_status: number | null
          max_attempts: number
          next_attempt_at: string
          payload: NonNullable<Json>
          status: string
          target_url: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          company_id: string
          created_at?: string
          delivered_at?: string | null
          event_id: string
          id?: string
          last_error?: string | null
          last_status?: number | null
          max_attempts?: number
          next_attempt_at?: string
          payload: NonNullable<Json>
          status?: string
          target_url: string
          type: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          company_id?: string
          created_at?: string
          delivered_at?: string | null
          event_id?: string
          id?: string
          last_error?: string | null
          last_status?: number | null
          max_attempts?: number
          next_attempt_at?: string
          payload?: NonNullable<Json>
          status?: string
          target_url?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wps_delivery_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wps_delivery_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
        ]
      }
      wps_event: {
        Row: {
          booking_id: string | null
          company_id: string
          external_event_id: string
          id: string
          location_id: string | null
          message: string | null
          plate: string | null
          raw: Json | null
          received_at: string
          status: string | null
          type: string
        }
        ComputedFields: never
        Insert: {
          booking_id?: string | null
          company_id: string
          external_event_id: string
          id?: string
          location_id?: string | null
          message?: string | null
          plate?: string | null
          raw?: Json | null
          received_at?: string
          status?: string | null
          type: string
        }
        Update: {
          booking_id?: string | null
          company_id?: string
          external_event_id?: string
          id?: string
          location_id?: string | null
          message?: string | null
          plate?: string | null
          raw?: Json | null
          received_at?: string
          status?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "wps_event_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "booking"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wps_event_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "marketing_booking_fact"
            referencedColumns: ["booking_id"]
          },
          {
            foreignKeyName: "wps_event_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wps_event_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "wps_event_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wps_event_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_point_proximity"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "wps_event_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_proximity"
            referencedColumns: ["location_id"]
          },
        ]
      }
    }
    Views: {
      checkout_card_funnel: {
        Row: {
          booking_code: string | null
          booking_status: Database["public"]["Enums"]["booking_status"] | null
          created_at: string | null
          http_status: number | null
          kind: string | null
          note: string | null
          request: Json | null
        }
        ComputedFields: never
        Relationships: []
      }
      flight_protection_monthly: {
        Row: {
          cancellation: number | null
          claims: number | null
          company_id: string | null
          delay: number | null
          month: string | null
          overage_cents: number | null
          overage_charged_cents: number | null
          partner_credit_cents: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "location_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "location_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
        ]
      }
      location_point_proximity: {
        Row: {
          destination_id: string | null
          destination_point_id: string | null
          distance_km: number | null
          is_nearest: boolean | null
          location_id: string | null
          point_name: string | null
          point_type: string | null
          sort_order: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "location_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "destination"
            referencedColumns: ["id"]
          },
        ]
      }
      location_proximity: {
        Row: {
          destination_code: string | null
          destination_id: string | null
          destination_name: string | null
          destination_short_name: string | null
          destination_type: string | null
          distance_km: number | null
          location_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "location_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "destination"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_booking_fact: {
        Row: {
          booking_id: string | null
          check_in_at: string | null
          check_out_at: string | null
          company_id: string | null
          contact_key: string | null
          created_at: string | null
          customer_email: string | null
          customer_name: string | null
          customer_phone: string | null
          fare_tier: Database["public"]["Enums"]["fare_tier"] | null
          is_purchase: boolean | null
          is_vacation_window: boolean | null
          location_id: string | null
          origin: string | null
          profile_id: string | null
          status: Database["public"]["Enums"]["booking_status"] | null
          total_amount: number | null
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
          vehicle_color: string | null
          vehicle_model: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "booking_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_point_proximity"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "booking_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_proximity"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "booking_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "location_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "location_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "wl_booking_import_target"
            referencedColumns: ["company_id"]
          },
        ]
      }
      wl_booking_import_target: {
        Row: {
          company_id: string | null
        }
        ComputedFields: never
        Insert: {
          company_id?: string | null
        }
        Update: {
          company_id?: string | null
        }
        Relationships: []
      }
      wl_mirror_target: {
        Row: {
          location_parking_type_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      wl_reconcile_target: {
        Row: {
          location_parking_type_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      _apply_pricing: {
        Args: {
          p_days?: number
          p_hourly_daily?: number
          p_inc_base?: number
          p_inc_mult?: number
          p_inc_one_day?: number
          p_inc_two_days?: number
          p_monthly_daily?: number
          p_monthly_fixed?: number
          p_source_strategy?: string
          p_source_tiers?: Json
          p_strategy: string
          p_surcharge_multiplier?: number
          p_tiers: Json
        }
        Returns: number
      }
      _create_booking_core: {
        Args: {
          p_add_on_ids: string[]
          p_check_in_at: string
          p_check_out_at: string
          p_coupon_code: string
          p_created_via_api_key_id: string
          p_customer_email: string
          p_customer_name: string
          p_customer_phone: string
          p_fare_tier?: Database["public"]["Enums"]["fare_tier"]
          p_has_pcd: boolean
          p_location_parking_type_id: string
          p_origin: string
          p_passenger_count: number
          p_profile_id: string
          p_vehicle_id: string
        }
        Returns: Json
      }
      _external_readiness: {
        Args: { p_company_id: string; p_location_id: string }
        Returns: Json
      }
      _hub_readiness: { Args: { p_location_id: string }; Returns: Json }
      _pricing_write: {
        Args: {
          p_base_price: number
          p_location_parking_type_id: string
          p_old_tiers?: Json
          p_rule: Json
          p_tiers: Json
        }
        Returns: string
      }
      _quote_booking: {
        Args: {
          p_add_on_ids: string[]
          p_api_key_id: string
          p_check_in_at: string
          p_check_out_at: string
          p_coupon_code: string
          p_fare_tier: Database["public"]["Enums"]["fare_tier"]
          p_has_pcd: boolean
          p_location_parking_type_id: string
          p_passenger_count: number
          p_profile_id: string
        }
        Returns: Json
      }
      account_has_history: { Args: { p_uid: string }; Returns: boolean }
      acquire_booking_capacity: {
        Args: { p_booking_id: string }
        Returns: boolean
      }
      addon_assert_company_access: {
        Args: { p_company_id: string }
        Returns: undefined
      }
      admin_close_support_ticket: { Args: { p_id: string }; Returns: undefined }
      admin_list_users: {
        Args: { p_limit?: number; p_offset?: number; p_search?: string }
        Returns: Json
      }
      admin_resolve_guarantee_claim: {
        Args: {
          p_covered_cents?: number
          p_id: string
          p_note?: string
          p_status: string
        }
        Returns: Json
      }
      admin_search: {
        Args: { p_limit?: number; p_query: string }
        Returns: {
          company_id: string
          id: string
          kind: string
          subtitle: string
          title: string
        }[]
      }
      admin_set_booking_commission: {
        Args: { p_booking_id: string; p_reason: string; p_rule_id: string }
        Returns: Json
      }
      admin_set_fare: {
        Args: {
          p_benefits: Json
          p_cancel_window_minutes?: number
          p_is_active: boolean
          p_is_popular: boolean
          p_label: string
          p_price_cents: number
          p_sort_order: number
          p_tier: Database["public"]["Enums"]["fare_tier"]
        }
        Returns: undefined
      }
      admin_set_tester: {
        Args: { p_enabled: boolean; p_user_id: string }
        Returns: undefined
      }
      admin_set_user_role: {
        Args: {
          p_role: Database["public"]["Enums"]["user_role"]
          p_user_id: string
        }
        Returns: undefined
      }
      amounts_company_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      anonymize_own_account: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      api_assert_lpt_company: {
        Args: { p_company_id: string; p_lpt_id: string }
        Returns: undefined
      }
      api_assert_scopes: { Args: { p_scopes: string[] }; Returns: undefined }
      api_cancel_booking: {
        Args: { p_booking_id: string; p_company_id: string; p_reason?: string }
        Returns: Json
      }
      api_change_booking_dates: {
        Args: {
          p_booking_id: string
          p_check_in: string
          p_check_out: string
          p_company_id: string
        }
        Returns: Json
      }
      api_change_booking_vehicle: {
        Args: {
          p_booking_id: string
          p_company_id: string
          p_license_plate?: string
          p_vehicle_id?: string
        }
        Returns: Json
      }
      api_checkin_booking: {
        Args: { p_booking_id: string; p_company_id: string }
        Returns: Json
      }
      api_checkout_booking: {
        Args: { p_booking_id: string; p_company_id: string }
        Returns: Json
      }
      api_create_booking: {
        Args: {
          p_add_on_ids?: string[]
          p_api_key_id: string
          p_check_in_at: string
          p_check_out_at: string
          p_company_id: string
          p_coupon_code?: string
          p_customer_email?: string
          p_customer_name?: string
          p_customer_phone?: string
          p_fare_tier?: Database["public"]["Enums"]["fare_tier"]
          p_has_pcd?: boolean
          p_idempotency_key?: string
          p_location_parking_type_id: string
          p_origin?: string
          p_passenger_count?: number
        }
        Returns: Json
      }
      api_delete_addon: {
        Args: { p_add_on_service_id: string; p_company_id: string }
        Returns: undefined
      }
      api_delete_coupon: {
        Args: { p_company_id: string; p_coupon_id: string }
        Returns: undefined
      }
      api_delete_discount: {
        Args: { p_company_id: string; p_discount_rule_id: string }
        Returns: undefined
      }
      api_get_booking: {
        Args: { p_booking_id: string; p_company_id: string }
        Returns: Json
      }
      api_get_location: {
        Args: { p_company_id: string; p_location_id: string }
        Returns: Json
      }
      api_key_assert_company_access: {
        Args: { p_company_id: string }
        Returns: undefined
      }
      api_key_verify: {
        Args: { p_key_hash: string; p_key_prefix: string }
        Returns: Json
      }
      api_list_addons: { Args: { p_company_id: string }; Returns: Json }
      api_list_bookings: {
        Args: {
          p_company_id: string
          p_from?: string
          p_limit?: number
          p_offset?: number
          p_status?: string
          p_to?: string
        }
        Returns: Json
      }
      api_list_coupons: { Args: { p_company_id: string }; Returns: Json }
      api_list_discounts: { Args: { p_company_id: string }; Returns: Json }
      api_list_locations: {
        Args: { p_company_id: string; p_limit?: number; p_offset?: number }
        Returns: Json
      }
      api_list_parking_types: {
        Args: { p_company_id: string; p_location_id: string }
        Returns: Json
      }
      api_list_reviews: {
        Args: { p_company_id: string; p_limit?: number }
        Returns: Json
      }
      api_location_occupancy: {
        Args: {
          p_company_id: string
          p_from: string
          p_location_id: string
          p_to: string
        }
        Returns: Json
      }
      api_respond_review: {
        Args: { p_company_id: string; p_response: string; p_review_id: string }
        Returns: undefined
      }
      api_set_coupon_active: {
        Args: {
          p_company_id: string
          p_coupon_id: string
          p_is_active: boolean
        }
        Returns: undefined
      }
      api_set_date_blocked: {
        Args: {
          p_blocked: boolean
          p_company_id: string
          p_date: string
          p_location_parking_type_id: string
        }
        Returns: Json
      }
      api_set_discount_active: {
        Args: {
          p_company_id: string
          p_discount_rule_id: string
          p_is_active: boolean
        }
        Returns: undefined
      }
      api_set_location_addon: {
        Args: {
          p_add_on_service_id: string
          p_company_id: string
          p_is_active: boolean
          p_location_id: string
          p_price_override: number
        }
        Returns: undefined
      }
      api_set_pricing: {
        Args: {
          p_base_price?: number
          p_company_id: string
          p_location_parking_type_id: string
          p_rule?: Json
          p_tiers?: Json
        }
        Returns: Json
      }
      api_simulate_price: {
        Args: {
          p_company_id: string
          p_days: number
          p_location_parking_type_id: string
        }
        Returns: Json
      }
      api_update_location: {
        Args: {
          p_address?: string
          p_company_id: string
          p_email?: string
          p_has_notice?: boolean
          p_location_id: string
          p_name?: string
          p_notice?: string
          p_phone?: string
          p_reservation_policy?: string
        }
        Returns: Json
      }
      api_update_parking_type: {
        Args: {
          p_capacity?: number
          p_company_id: string
          p_has_minimum_date?: boolean
          p_has_minimum_stay?: boolean
          p_is_active?: boolean
          p_location_parking_type_id: string
          p_minimum_date?: string
          p_minimum_stay_unit?: string
          p_minimum_stay_value?: number
          p_near_capacity_message?: string
          p_near_capacity_threshold?: number
        }
        Returns: Json
      }
      api_upsert_addon: {
        Args: {
          p_base_price: number
          p_code: string
          p_company_id: string
          p_description: string
          p_id: string
          p_is_active: boolean
          p_name: string
          p_sort_order: number
        }
        Returns: string
      }
      api_upsert_coupon: {
        Args: {
          p_code: string
          p_company_id: string
          p_description: string
          p_discount_type: string
          p_discount_value: number
          p_id: string
          p_is_active: boolean
          p_max_uses: number
          p_min_amount: number
          p_min_days: number
          p_parking_type_ids: string[]
          p_per_user_limit: number
          p_sort_order: number
          p_valid_from: string
          p_valid_until: string
        }
        Returns: string
      }
      api_upsert_discount: {
        Args: {
          p_advance_days: number
          p_allow_coupon_stack: boolean
          p_company_id: string
          p_description: string
          p_discount_type: string
          p_discount_value: number
          p_id: string
          p_is_active: boolean
          p_location_id: string
          p_min_amount: number
          p_min_days: number
          p_name: string
          p_parking_type_ids: string[]
          p_priority: number
          p_sort_order: number
          p_valid_from: string
          p_valid_until: string
        }
        Returns: string
      }
      api_wps_event: {
        Args: {
          p_booking_code?: string
          p_company_id: string
          p_external_event_id: string
          p_location_ref?: string
          p_occurred_at?: string
          p_plate?: string
          p_type: string
        }
        Returns: Json
      }
      apply_coupon_to_booking: {
        Args: { p_booking_id: string; p_code: string }
        Returns: Json
      }
      apply_fare_upgrade: {
        Args: {
          p_booking_id: string
          p_target_tier: Database["public"]["Enums"]["fare_tier"]
        }
        Returns: Json
      }
      apply_paid_date_change: {
        Args: {
          p_acquire?: boolean
          p_actor_id?: string
          p_actor_role?: string
          p_booking_id: string
          p_check_in: string
          p_check_out: string
          p_quote?: Json
        }
        Returns: Json
      }
      apply_payment_webhook_status: {
        Args: {
          p_new_status: Database["public"]["Enums"]["payment_status"]
          p_payment_id: string
          p_set_paid_at?: boolean
        }
        Returns: {
          applied: boolean
          effective_status: Database["public"]["Enums"]["payment_status"]
        }[]
      }
      assert_check_in_not_past: {
        Args: { p_check_in: string }
        Returns: undefined
      }
      assist_booking_situation: {
        Args: { p_company_id: string; p_ref: string }
        Returns: Json
      }
      assist_find_booking: {
        Args: { p_company_id: string; p_limit?: number; p_query: string }
        Returns: Json
      }
      availability_batch: {
        Args: {
          p_check_in_at: string
          p_check_out_at: string
          p_lpt_ids: string[]
        }
        Returns: {
          capacity: number
          location_parking_type_id: string
          near_capacity: boolean
          near_capacity_message: string
          remaining: number
          sold_out: boolean
        }[]
      }
      booking_access_code: {
        Args: { p_booking_code: string }
        Returns: {
          code: string
          pending: boolean
        }[]
      }
      booking_apply_commission: {
        Args: { p_attribution?: Json; p_booking_id: string }
        Returns: Json
      }
      booking_attribution: {
        Args: { p_from: string; p_location_ids?: string[]; p_to: string }
        Returns: Json
      }
      booking_extra_days_table: {
        Args: { p_booking_id: string }
        Returns: Json
      }
      booking_gateway_trail: { Args: { p_booking_id: string }; Returns: Json }
      booking_history: { Args: { p_booking_id: string }; Returns: Json }
      booking_priority_for_phones: {
        Args: { p_phones: string[] }
        Returns: Json
      }
      booking_reminders_expected_key: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      bookings_filter_options: {
        Args: { p_company_ids?: string[] }
        Returns: Json
      }
      bookings_list_page: {
        Args: {
          p_add_on?: string
          p_affiliated?: boolean
          p_attendance?: string
          p_channel_origins?: string[]
          p_company_ids?: string[]
          p_date_field?: string
          p_from?: string
          p_limit?: number
          p_location_ids?: string[]
          p_offset?: number
          p_partner_view?: boolean
          p_payment?: string
          p_pcd?: boolean
          p_plate_changed?: boolean
          p_search?: string
          p_source?: string
          p_statuses?: string[]
          p_to?: string
          p_utm_source?: string
          p_with_summary?: boolean
        }
        Returns: Json
      }
      cancel_booking_with_release: {
        Args: { p_booking_id: string; p_reason?: string }
        Returns: Database["public"]["Enums"]["booking_status"]
      }
      change_booking_dates: {
        Args: { p_booking_id: string; p_check_in: string; p_check_out: string }
        Returns: Json
      }
      check_availability: {
        Args: {
          p_check_in_at: string
          p_check_out_at: string
          p_company: string
          p_location: string
          p_parking_type: string
        }
        Returns: Json
      }
      check_in_in_past: { Args: { p_check_in: string }; Returns: boolean }
      checkout_handoff_redeem: {
        Args: { p_hash: string; p_prefix: string }
        Returns: Json
      }
      claim_spot_guarantee: { Args: { p_booking_code: string }; Returns: Json }
      commission_channel_report: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      commission_domain: { Args: { p: string }; Returns: string }
      company_access_link_done: {
        Args: { p_company_id: string }
        Returns: boolean
      }
      company_access_link_redeem: {
        Args: { p_hash: string; p_prefix: string }
        Returns: Json
      }
      company_access_link_revoke: { Args: { p_id: string }; Returns: undefined }
      company_can_receive: { Args: { p_company_id: string }; Returns: boolean }
      company_has_wl: { Args: { p_company_id: string }; Returns: boolean }
      company_is_silent: { Args: { p_company_id: string }; Returns: boolean }
      company_list_members: {
        Args: { p_company_id: string }
        Returns: {
          created_at: string
          email: string
          full_name: string
          profile_id: string
          role: Database["public"]["Enums"]["company_role"]
        }[]
      }
      company_private_fields: {
        Args: { p_company_ids: string[] }
        Returns: {
          anticipation_fee_payer: string
          contract_accepted_at: string
          contract_accepted_by: string
          contract_sha256: string
          contract_version: string
          gateway_split_enabled: boolean
          hub_relationship: string
          id: string
          installments_interest_free: number
          installments_max: number
          monthly_revenue_goal_cents: number
          payout_auto_day: number
          payout_auto_enabled: boolean
          payout_release_days: number
          wl_domain: string
          wl_public_domain: string
          wl_sync_enabled: boolean
          wps_webhook_enabled: boolean
          wps_webhook_url: string
        }[]
      }
      company_remove_member: {
        Args: { p_company_id: string; p_profile_id: string }
        Returns: undefined
      }
      company_scope_emails: {
        Args: { p_company_id: string; p_scope: string }
        Returns: string[]
      }
      company_set_gateway_split: {
        Args: { p_company_id: string; p_enabled: boolean }
        Returns: undefined
      }
      company_set_member_role: {
        Args: {
          p_company_id: string
          p_profile_id: string
          p_role: Database["public"]["Enums"]["company_role"]
        }
        Returns: undefined
      }
      company_set_payout_release_days: {
        Args: { p_company_id: string; p_days: number }
        Returns: undefined
      }
      company_set_payout_schedule: {
        Args: { p_company_id: string; p_day: number; p_enabled: boolean }
        Returns: undefined
      }
      confirm_or_refund_booking: {
        Args: { p_booking_id: string; p_payment_id: string }
        Returns: Json
      }
      counter_booking_json: {
        Args: { p_booking_id: string; p_items?: boolean }
        Returns: Json
      }
      counter_can_open_booking: { Args: { p_code: string }; Returns: boolean }
      counter_can_see_booking: {
        Args: { p_booking_id: string }
        Returns: boolean
      }
      counter_can_see_vehicle: {
        Args: { p_vehicle_id: string }
        Returns: boolean
      }
      counter_company_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      coupon_assert_company_access: {
        Args: { p_company_id: string }
        Returns: undefined
      }
      coupon_customer_stats: {
        Args: { p_profile_id: string }
        Returns: {
          days_since_last: number
          paid_count: number
        }[]
      }
      coupon_evaluate: {
        Args: {
          p_code: string
          p_company_parking_type_id: string
          p_days: number
          p_location_id: string
          p_profile_id: string
          p_subtotal: number
        }
        Returns: {
          coupon_id: string
          discount: number
          error_code: string
        }[]
      }
      coupon_redeem: { Args: { p_code: string }; Returns: Json }
      create_booking_atomic: {
        Args: {
          p_add_on_ids?: string[]
          p_check_in_at: string
          p_check_out_at: string
          p_coupon_code?: string
          p_fare_tier?: Database["public"]["Enums"]["fare_tier"]
          p_has_pcd?: boolean
          p_location_parking_type_id: string
          p_origin?: string
          p_passenger_count?: number
          p_profile_id: string
          p_vehicle_id?: string
        }
        Returns: Json
      }
      cron_complete_bookings: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      cron_dispatch_site_rebuild: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      cron_expire_date_change_holds: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      cron_expire_pending_bookings: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      cron_key_matches: {
        Args: { p_key: string; p_name: string }
        Returns: boolean
      }
      cron_prune_api_request_log: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      cron_prune_checkout_handoff: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      cron_prune_identity_assertion: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      cron_prune_integration_logs: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      cron_prune_otp_request_log: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      cron_prune_site_rebuild_request: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      current_company_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      current_member_scopes: {
        Args: { p_company_id: string }
        Returns: string[]
      }
      current_owner_company_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      current_user_role: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["user_role"]
      }
      customer_coupon_wallet: {
        Args: {
          p_booking_id?: string
          p_check_in_at?: string
          p_check_out_at?: string
          p_location_parking_type_id?: string
        }
        Returns: Json
      }
      destination_price_freshness: {
        Args: { p_destination?: string }
        Returns: {
          destination_slug: string
          price_updated_at: string
          price_verified_at: string
        }[]
      }
      destination_price_index: {
        Args: { p_days?: number[]; p_destination?: string }
        Returns: Json
      }
      destination_prospect_cards: {
        Args: { p_destination_slug: string }
        Returns: {
          address: string
          amenities: Json
          description: string
          distance_km: number
          google_fetched_at: string
          google_maps_url: string
          google_place_id: string
          google_rating: number
          google_rating_count: number
          id: string
          latitude: number
          longitude: number
          name: string
          public_name: string
          public_path: string
          public_slug: string
          reference_name: string
          researched_at: string
          researched_biweekly_brl: number
          researched_daily_brl: number
          researched_monthly_brl: number
          researched_weekly_brl: number
          slug: string
        }[]
      }
      destination_unit_distances: {
        Args: { p_destination_slug: string }
        Returns: {
          company_name: string
          distance_m: number
          location_public_name: string
          location_public_slug: string
          point_name: string
        }[]
      }
      discount_assert_company_access: {
        Args: { p_company_id: string }
        Returns: undefined
      }
      discount_evaluate: {
        Args: {
          p_base_price: number
          p_check_in_at: string
          p_company_parking_type_id: string
          p_days: number
          p_location_id: string
        }
        Returns: {
          allow_coupon_stack: boolean
          discount: number
          discount_rule_id: string
          label: string
        }[]
      }
      enqueue_knowledge_resync: {
        Args: { p_op: string; p_source_id: string; p_source_type: string }
        Returns: undefined
      }
      expire_paid_date_change_hold: {
        Args: { p_payment_id: string }
        Returns: Json
      }
      extend_booking_flight_delay: {
        Args: {
          p_actor?: string
          p_booking_id: string
          p_flight_number?: string
          p_kind?: string
          p_new_check_out_at: string
          p_reason?: string
        }
        Returns: Json
      }
      external_checkout_url: {
        Args: {
          lpt: Omit<
            Database["public"]["Tables"]["location_parking_type"]["Row"],
            Database["public"]["Tables"]["location_parking_type"]["ComputedFields"]
          >
        }
        Returns: string
      }
      faq_slugify: { Args: { t: string }; Returns: string }
      ficha_esconde_navegacao: {
        Args: {
          p_location_id: string
          p_referrer?: string
          p_utm_source?: string
        }
        Returns: boolean
      }
      finance_company_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      find_user_by_identifier: {
        Args: { p_channel: string; p_identifier: string }
        Returns: string
      }
      flight_overage_days: {
        Args: { p_actual: string; p_covered: string }
        Returns: number
      }
      gateway_fee_measured: { Args: { p_days?: number }; Returns: Json }
      generate_unique_company_slug: {
        Args: { p_name: string }
        Returns: string
      }
      generate_unique_location_slug: {
        Args: { p_company_id: string; p_name: string }
        Returns: string
      }
      get_booking_hold_grace_minutes: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_booking_hold_max_minutes: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_booking_hold_minutes: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_current_legal_document: {
        Args: { p_slug: string }
        Returns: {
          content: string
          published_at: string
          slug: string
          title: string
          version: number
        }[]
      }
      get_my_identities: { Args: Record<PropertyKey, never>; Returns: Json }
      get_my_membership: { Args: Record<PropertyKey, never>; Returns: Json }
      get_my_referrals: { Args: Record<PropertyKey, never>; Returns: Json }
      get_my_wallet: { Args: Record<PropertyKey, never>; Returns: Json }
      get_or_create_referral_code: {
        Args: { p_profile_id?: string }
        Returns: string
      }
      get_pricing_data: {
        Args: {
          p_company: string
          p_location?: string
          p_parking_type?: string
        }
        Returns: {
          company_name: string
          company_slug: string
          hourly_daily_rate: number
          hourly_hours_per_day: number
          incremental_base: number
          incremental_multiplier: number
          incremental_one_day_price: number
          incremental_two_days_price: number
          location_name: string
          location_slug: string
          monthly_daily_rate: number
          monthly_fixed_price: number
          old_price_multiplier: number
          old_price_strategy: string
          parking_type_code: string
          parking_type_name: string
          source_strategy: string
          source_tiers: Json
          strategy: string
          surcharge_multiplier: number
          tiers: Json
        }[]
      }
      get_unit_fares: {
        Args: { p_location_parking_type_id?: string }
        Returns: {
          benefits: Json
          cancel_window_minutes: number
          is_popular: boolean
          label: string
          price_cents: number
          sort_order: number
          tier: Database["public"]["Enums"]["fare_tier"]
        }[]
      }
      has_platform_scope: { Args: { p_scope: string }; Returns: boolean }
      hold_paid_date_change: {
        Args: {
          p_booking_id: string
          p_check_in: string
          p_check_out: string
          p_extension?: boolean
        }
        Returns: Json
      }
      home_featured_offers: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          location_id: string
          location_slug: string
          operator_slug: string
          parking_type_code: string
          public_path: string
          sort_order: number
        }[]
      }
      hub_create_platform_api_key: {
        Args: {
          p_environment: string
          p_expires_at?: string
          p_name: string
          p_scopes: string[]
        }
        Returns: Json
      }
      hub_list_platform_api_keys: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      hub_revoke_platform_api_key: {
        Args: { p_id: string }
        Returns: undefined
      }
      identity_assertion_begin: {
        Args: { p_api_key_id: string; p_ip?: string; p_phone_hash: string }
        Returns: string
      }
      identity_assertion_capture: {
        Args: { p_otp: string; p_phone_hash: string }
        Returns: boolean
      }
      identity_assertion_finish: {
        Args: {
          p_error?: string
          p_id: string
          p_new_account?: boolean
          p_ok: boolean
          p_profile_id?: string
        }
        Returns: undefined
      }
      identity_assertion_take: { Args: { p_id: string }; Returns: string }
      inbox_attend: {
        Args: { p_actor_key: string; p_actor_label: string; p_thread: string }
        Returns: Json
      }
      inbox_attend_clear: { Args: { p_thread: string }; Returns: undefined }
      inbox_attend_seed: {
        Args: { p_actor_key: string; p_thread: string }
        Returns: undefined
      }
      inbox_booking_rows: {
        Args: {
          p_booking_ids?: string[]
          p_emails?: string[]
          p_limit?: number
          p_name?: string
          p_phones?: string[]
          p_wl_ids?: string[]
        }
        Returns: {
          check_in_at: string
          check_out_at: string
          code: string
          company_name: string
          criada_em: string
          customer_email: string
          customer_name: string
          customer_phone: string
          detalhes: Json
          fare_tier: string
          id: string
          location_name: string
          open_tickets: number
          por_email: boolean
          por_telefone: boolean
          por_vinculo: boolean
          status: string
          tipo: string
        }[]
      }
      inbox_customer_search: { Args: { p_query: string }; Returns: Json }
      inbox_note_add: {
        Args: {
          p_actor: string
          p_actor_label: string
          p_body: string
          p_thread: string
        }
        Returns: Json
      }
      inbox_note_remove: {
        Args: { p_actor: string; p_id: string; p_thread: string }
        Returns: boolean
      }
      inbox_notes: { Args: { p_thread: string }; Returns: Json }
      inbox_phone10: { Args: { p: string }; Returns: string }
      inbox_thread_customer: {
        Args: { p_phone: string; p_thread: string }
        Returns: Json
      }
      inbox_thread_link_add: {
        Args: {
          p_actor?: string
          p_kind: string
          p_phone?: string
          p_source: string
          p_thread: string
          p_value: string
        }
        Returns: string
      }
      inbox_thread_link_remove: {
        Args: { p_id: string; p_thread: string }
        Returns: boolean
      }
      integration_connection_secret: {
        Args: { p_connection_id: string }
        Returns: string
      }
      integration_connections: {
        Args: { p_company_id?: string }
        Returns: {
          auth_failed_at: string
          company_id: string
          company_name: string
          config: Json
          created_at: string
          enabled: boolean
          failed_24h: number
          has_secret: boolean
          id: string
          last_delivered_at: string
          last_test_at: string
          last_test_detail: string
          last_test_ok: boolean
          location_id: string
          location_name: string
          pending_count: number
          provider: string
          secret_hint: string
          send_hub_bookings: boolean
          send_site_bookings: boolean
          updated_at: string
        }[]
      }
      integration_deliver_expected_key: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      integration_delivery_claim: {
        Args: { p_delivery_id?: string; p_lease?: string; p_limit?: number }
        Returns: {
          attempts: number
          booking_id: string
          company_id: string
          config: Json
          connection_enabled: boolean
          connection_id: string
          email_held_at: string
          hold_released_at: string
          hold_until: string
          id: string
          location_id: string
          max_attempts: number
          operation: string
          payload: Json
          provider: string
          source: string
          wl_order_id: number
        }[]
      }
      integration_health: {
        Args: Record<PropertyKey, never>
        Returns: {
          auth_failed_at: string
          company_name: string
          connection_id: string
          enabled: boolean
          failed_24h: number
          last_delivered_at: string
          location_name: string
          provider: string
          stuck_pending: number
        }[]
      }
      integration_hold_release_claim: {
        Args: { p_limit?: number }
        Returns: {
          booking_id: string
          company_id: string
          connection_id: string
          email_held_at: string
          id: string
          last_error: string
          provider: string
        }[]
      }
      integration_set_secret: {
        Args: { p_connection_id: string; p_secret: string }
        Returns: undefined
      }
      integration_store_access_code: {
        Args: { p_code: string; p_delivery_id: string }
        Returns: Json
      }
      integration_upsert_connection: {
        Args: {
          p_config?: Json
          p_enabled?: boolean
          p_location_id: string
          p_provider: string
          p_send_hub_bookings?: boolean
          p_send_site_bookings?: boolean
        }
        Returns: string
      }
      is_company_owner: { Args: { p_company_id: string }; Returns: boolean }
      is_hub_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_tester: { Args: Record<PropertyKey, never>; Returns: boolean }
      knowledge_embed_key_valid: { Args: { p_key: string }; Returns: boolean }
      knowledge_queue_claim: {
        Args: { p_limit?: number }
        Returns: {
          attempts: number
          enqueued_at: string
          id: string
          last_error: string | null
          max_attempts: number
          next_attempt_at: string
          op: string
          source_id: string
          source_type: string
          status: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "knowledge_source_queue"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      location_address_audit_policy: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      location_address_audit_queue: {
        Args: { p_limit?: number }
        Returns: {
          address: string
          destination_code: string
          google_place_id: string
          latitude: number
          location_id: string
          location_name: string
          longitude: number
        }[]
      }
      location_address_audit_record: {
        Args: {
          p_address?: string
          p_business_status?: string
          p_error?: string
          p_latitude?: number
          p_location_id: string
          p_longitude?: number
          p_maps_url?: string
          p_name?: string
          p_name_similarity?: number
          p_place_id?: string
          p_status: string
        }
        Returns: Json
      }
      location_address_door: { Args: { p_address: string }; Returns: string }
      location_address_key: { Args: { p_address: string }; Returns: string }
      location_address_number: { Args: { p_address: string }; Returns: string }
      location_address_scan: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      location_external_readiness: {
        Args: { p_location_id: string }
        Returns: Json
      }
      location_has_photo: { Args: { p_photos: Json }; Returns: boolean }
      location_hub_readiness: { Args: { p_location_id: string }; Returns: Json }
      location_occupancy_daily: {
        Args: { p_from: string; p_location_ids?: string[]; p_to: string }
        Returns: {
          capacity: number
          date: string
          hub: number
          wl: number
        }[]
      }
      location_public_path: {
        Args: {
          l: Omit<
            Database["public"]["Tables"]["location"]["Row"],
            Database["public"]["Tables"]["location"]["ComputedFields"]
          >
        }
        Returns: string
      }
      locations_high_demand_today: {
        Args: { p_location_ids: string[] }
        Returns: {
          location_id: string
        }[]
      }
      locations_proximity: {
        Args: { p_destination_id?: string; p_lat: number; p_lng: number }
        Returns: {
          distance_km: number
          location_id: string
          nearest_terminal_distance_km: number
          nearest_terminal_name: string
        }[]
      }
      log_booking_modification: {
        Args: {
          p_actor_id?: string
          p_actor_role?: string
          p_amount_delta_cents?: number
          p_booking_id: string
          p_changes?: Json
          p_reason?: string
          p_type: Database["public"]["Enums"]["booking_modification_type"]
        }
        Returns: string
      }
      log_checkout_event: {
        Args: {
          p_booking_code: string
          p_detail?: Json
          p_http_status?: number
          p_kind: string
        }
        Returns: undefined
      }
      log_external_exit: {
        Args: {
          p_check_in_at?: string
          p_check_out_at?: string
          p_location_parking_type_id: string
          p_session_id: string
          p_utm_campaign?: string
          p_utm_medium?: string
          p_utm_source?: string
        }
        Returns: boolean
      }
      lowest_daily_rate: {
        Args: { p_days?: number[]; p_lpt_ids: string[] }
        Returns: {
          daily: number
          days: number
          location_parking_type_id: string
          min_stay_days: number
          old_total: number
          total: number
        }[]
      }
      manager_business_prospect_add_note: {
        Args: { p_content: string; p_prospect_id: string }
        Returns: string
      }
      manager_business_prospect_contact_add: {
        Args: { p_channel: string; p_prospect_id: string }
        Returns: boolean
      }
      manager_business_prospect_detail: {
        Args: { p_prospect_id: string }
        Returns: Json
      }
      manager_business_prospect_import_csv: {
        Args: { p_leads: Json }
        Returns: Json
      }
      manager_business_prospect_move: {
        Args: {
          p_prospect_id: string
          p_status: Database["public"]["Enums"]["prospect_status"]
        }
        Returns: undefined
      }
      manager_business_prospect_reminder_add: {
        Args: { p_content: string; p_due_at: string; p_prospect_id: string }
        Returns: string
      }
      manager_business_prospect_reminder_delete: {
        Args: { p_reminder_id: string }
        Returns: undefined
      }
      manager_business_prospect_reminder_set_done: {
        Args: { p_done: boolean; p_reminder_id: string }
        Returns: undefined
      }
      manager_business_prospect_save: {
        Args: { p_data: Json; p_id: string }
        Returns: string
      }
      manager_business_prospects: {
        Args: {
          p_aeroporto?: string
          p_destination_id?: string
          p_status?: Database["public"]["Enums"]["prospect_status"]
        }
        Returns: {
          aeroporto: string
          cnpj: string
          converted_at: string
          converted_company_id: string
          created_at: string
          destination_id: string
          destination_name: string
          email: string
          id: string
          next_reminder_at: string
          nome_fantasia: string
          note_count: number
          open_reminder_count: number
          razao_social: string
          responsible_avatar_url: string
          responsible_id: string
          responsible_name: string
          socio_admin: string
          status: Database["public"]["Enums"]["prospect_status"]
          status_changed_at: string
          updated_at: string
          whatsapp_comercial: string
        }[]
      }
      manager_company_restricted: {
        Args: { p_company_ids: string[] }
        Returns: {
          contract_accepted_ip: string
          has_wps_webhook_secret: boolean
          id: string
          take_rate_bps: number
          wl_tenant_key: string
        }[]
      }
      manager_daily_flow: {
        Args: { p_date: string; p_location_ids?: string[]; p_source?: string }
        Returns: Json
      }
      manager_dashboard_overview: {
        Args: {
          p_compare_from?: string
          p_compare_to?: string
          p_from: string
          p_location_ids?: string[]
          p_source?: string
          p_to: string
        }
        Returns: Json
      }
      manager_external_exit_clicks: {
        Args: { p_from?: string; p_location_ids?: string[]; p_to?: string }
        Returns: {
          clicks: number
          company_name: string
          company_slug: string
          last_click_at: string
          location_slug: string
          parking_type_code: string
          parking_type_name: string
          sessions: number
        }[]
      }
      manager_list_platform_coupons: {
        Args: Record<PropertyKey, never>
        Returns: {
          audience: Database["public"]["Enums"]["coupon_audience"]
          audience_inactive_days: number | null
          code: string
          company_id: string | null
          created_at: string
          description: string | null
          discount_type: Database["public"]["Enums"]["discount_type"]
          discount_value: number
          funded_by: Database["public"]["Enums"]["coupon_funding"]
          id: string
          is_active: boolean
          is_advertised: boolean
          max_discount_amount: number | null
          max_uses: number | null
          min_amount: number | null
          min_days: number | null
          per_user_limit: number | null
          sort_order: number
          terms: string | null
          times_used: number
          title: string | null
          updated_at: string
          valid_from: string | null
          valid_until: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "coupon"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      manager_location_address_apply: {
        Args: {
          p_address?: string
          p_google_maps_url?: string
          p_google_place_id?: string
          p_latitude?: number
          p_location_id: string
          p_longitude?: number
          p_note?: string
          p_relink_destination?: boolean
        }
        Returns: Json
      }
      manager_location_address_audit: {
        Args: { p_only_flagged?: boolean }
        Returns: {
          address: string
          company_name: string
          decision: string
          decision_note: string
          destination_code: string
          destination_id: string
          destination_name: string
          distance_km: number
          drift_m: number
          fetch_error: string
          flags: string[]
          google_maps_url: string
          google_place_id: string
          is_listed: boolean
          latitude: number
          location_id: string
          location_name: string
          longitude: number
          match_address: string
          match_business_status: string
          match_latitude: number
          match_longitude: number
          match_maps_url: string
          match_name: string
          match_place_id: string
          name_similarity: number
          reviewed_at: string
          scanned_at: string
          slug: string
          status: string
          suggested_destination_code: string
          suggested_distance_km: number
          verified_at: string
          verify_status: string
        }[]
      }
      manager_location_address_dismiss: {
        Args: { p_location_id: string; p_note?: string }
        Returns: undefined
      }
      manager_location_address_scan: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      manager_price_research_coverage: {
        Args: Record<PropertyKey, never>
        Returns: {
          com_preco: number
          country: string
          destination_code: string
          destination_name: string
          falha_mais_comum: string
          fichas: number
          nunca_tentadas: number
          sem_preco: number
          ultimo_sucesso: string
          vencem_em_30_dias: number
          vencidas: number
        }[]
      }
      manager_price_research_decide: {
        Args: { p_action: string; p_id: string; p_note?: string }
        Returns: undefined
      }
      manager_price_research_pending: {
        Args: Record<PropertyKey, never>
        Returns: {
          atual_biweekly_brl: number
          atual_daily_brl: number
          atual_monthly_brl: number
          atual_researched_at: string
          atual_weekly_brl: number
          biweekly_brl: number
          confidence: number
          created_at: string
          daily_brl: number
          destination_name: string
          evidence: string
          fetched_at: string
          id: string
          min_stay_days: number
          model: string
          monthly_brl: number
          notes: string
          prospect_location_id: string
          prospect_name: string
          review_reason: string
          source_type: string
          source_url: string
          status: string
          weekly_brl: number
        }[]
      }
      manager_price_research_recent: {
        Args: { p_days?: number }
        Returns: {
          anterior_daily_brl: number
          anterior_researched_at: string
          anterior_weekly_brl: number
          biweekly_brl: number
          confidence: number
          daily_brl: number
          decided_at: string
          destination_name: string
          evidence: string
          fetched_at: string
          id: string
          monthly_brl: number
          pode_desfazer: boolean
          prospect_location_id: string
          prospect_name: string
          published_by: string
          source_type: string
          source_url: string
          weekly_brl: number
        }[]
      }
      manager_price_research_revert: {
        Args: { p_id: string; p_note?: string }
        Returns: undefined
      }
      manager_prospect_goal: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          done: number
          email: string
          full_name: string
          period: string
          period_end: string
          period_start: string
          prev_done: number
          target: number
          user_id: string
        }[]
      }
      manager_prospect_goal_config: {
        Args: Record<PropertyKey, never>
        Returns: {
          period: string
          target: number
        }[]
      }
      manager_prospect_goal_set: {
        Args: { p_period: string; p_target: number }
        Returns: undefined
      }
      manager_prospect_location_delete: {
        Args: { p_id: string }
        Returns: undefined
      }
      manager_prospect_location_precheck: {
        Args: {
          p_google_place_id?: string
          p_id?: string
          p_latitude: number
          p_longitude: number
          p_slug?: string
        }
        Returns: Json
      }
      manager_prospect_location_save: {
        Args: {
          p_address?: string
          p_amenities?: Json
          p_data_source?: string
          p_description?: string
          p_destination_id?: string
          p_google_maps_url?: string
          p_google_place_id?: string
          p_id: string
          p_is_published?: boolean
          p_latitude: number
          p_longitude: number
          p_name: string
          p_phone?: string
          p_research_source?: string
          p_researched_at?: string
          p_researched_biweekly_brl?: number
          p_researched_daily_brl?: number
          p_researched_monthly_brl?: number
          p_researched_weekly_brl?: number
          p_slug: string
        }
        Returns: string
      }
      manager_prospect_location_set_state: {
        Args: {
          p_id: string
          p_is_published?: boolean
          p_notified?: boolean
          p_reviewed?: boolean
        }
        Returns: undefined
      }
      manager_prospect_locations: {
        Args: { p_destination_id?: string; p_search?: string; p_state?: string }
        Returns: {
          address: string
          amenities: Json
          converted_at: string
          converted_company_id: string
          converted_location_id: string
          converted_location_name: string
          created_at: string
          data_source: string
          description: string
          destination_id: string
          destination_name: string
          destination_slug: string
          distance_m: number
          google_maps_url: string
          google_place_id: string
          id: string
          is_published: boolean
          last_reviewed_at: string
          latitude: number
          longitude: number
          name: string
          notified_owner_at: string
          phone: string
          place_id_conflict_name: string
          research_source: string
          researched_at: string
          researched_biweekly_brl: number
          researched_daily_brl: number
          researched_monthly_brl: number
          researched_weekly_brl: number
          slug: string
          state: string
          updated_at: string
        }[]
      }
      manager_prospect_ranking: {
        Args: { p_period?: string }
        Returns: {
          avatar_url: string
          contacted: number
          email: string
          full_name: string
          sold: number
          user_id: string
        }[]
      }
      manager_prospect_seller_grant: {
        Args: { p_email: string }
        Returns: string
      }
      manager_prospect_seller_revoke: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      manager_prospect_team: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          full_name: string
          is_admin: boolean
          is_seller: boolean
          user_id: string
        }[]
      }
      manager_prospect_team_goal: {
        Args: Record<PropertyKey, never>
        Returns: {
          done: number
          people: number
          period: string
          period_end: string
          period_start: string
          target_per_person: number
          team_target: number
        }[]
      }
      manager_set_platform_coupon_active: {
        Args: { p_coupon_id: string; p_is_active: boolean }
        Returns: undefined
      }
      manager_upsert_platform_coupon: {
        Args: {
          p_audience: string
          p_audience_inactive_days: number
          p_code: string
          p_description: string
          p_discount_type: string
          p_discount_value: number
          p_id: string
          p_is_active: boolean
          p_is_advertised: boolean
          p_max_discount_amount: number
          p_max_uses: number
          p_min_amount: number
          p_min_days: number
          p_per_user_limit: number
          p_sort_order: number
          p_terms: string
          p_title: string
          p_valid_from: string
          p_valid_until: string
        }
        Returns: string
      }
      manager_wl_health: { Args: Record<PropertyKey, never>; Returns: Json }
      marketing_assist_resolve: {
        Args: { p_token_hash: string }
        Returns: Json
      }
      marketing_audit_write: {
        Args: {
          p_action: string
          p_actor: Json
          p_after?: Json
          p_before?: Json
          p_entity: string
          p_entity_id: string
          p_reason?: string
        }
        Returns: undefined
      }
      marketing_breakdown: {
        Args: {
          p_definition?: Json
          p_dimension: string
          p_location_ids?: string[]
        }
        Returns: Json
      }
      marketing_breakdown_rotulo: {
        Args: { p_dimension: string; p_valor: string }
        Returns: string
      }
      marketing_campaign_cost: {
        Args: { p_campaign_id: string }
        Returns: Json
      }
      marketing_campaign_eligible: {
        Args: { p_campaign_id: string }
        Returns: {
          contact_id: string
          contact_key: string
          created_at: string
          doc: Json
        }[]
      }
      marketing_campaign_results: {
        Args: { p_campaign_id: string; p_window_days?: number }
        Returns: Json
      }
      marketing_campaign_scope: {
        Args: { p_campaign_id: string }
        Returns: Json
      }
      marketing_can_manage: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      marketing_canvas_shape_problems: {
        Args: { p_canvas: Json }
        Returns: string[]
      }
      marketing_channel: {
        Args: {
          p_click_id_type: string
          p_company_keys?: string[]
          p_origin: string
          p_referrer: string
          p_utm_medium: string
          p_utm_source: string
        }
        Returns: string
      }
      marketing_channel_key: { Args: { p: string }; Returns: string }
      marketing_channel_label: { Args: { p_channel: string }; Returns: string }
      marketing_channel_summary: {
        Args: {
          p_compare_from?: string
          p_compare_to?: string
          p_from: string
          p_location_ids?: string[]
          p_source?: string
          p_to: string
        }
        Returns: Json
      }
      marketing_contact_address: {
        Args: { p_contact_id: string }
        Returns: {
          email: string
          email_suppressed: boolean
          phone: string
          whatsapp_suppressed: boolean
        }[]
      }
      marketing_contact_doc: {
        Args: { p_location_ids?: string[] }
        Returns: {
          contact_key: string
          doc: Json
        }[]
      }
      marketing_contact_extras: {
        Args: { p_location_ids?: string[] }
        Returns: {
          contact_key: string
          extras: Json
        }[]
      }
      marketing_contact_key: {
        Args: { p_email: string; p_phone: string; p_profile_id: string }
        Returns: string
      }
      marketing_contact_metrics: {
        Args: { p_from?: string; p_location_ids?: string[]; p_to?: string }
        Returns: {
          abandoned: boolean
          abandoned_check_in: string
          abandoned_check_out: string
          avg_gap_days: number
          avg_lead_days: number
          avg_stay_days: number
          avg_ticket: number
          bookings_180: number
          bookings_30: number
          bookings_365: number
          bookings_90: number
          bookings_count: number
          cancelled_count: number
          cohort: Database["public"]["Enums"]["marketing_cohort"]
          contact_key: string
          days_since_first: number
          days_since_last: number
          display_name: string
          distinct_locations: number
          email: string
          first_booking_at: string
          growth_stage: Database["public"]["Enums"]["marketing_growth_stage"]
          last_booking_at: string
          last_location_id: string
          last_ticket: number
          phone: string
          profile_id: string
          second_booking_at: string
          subscription_candidate: boolean
          top_dow: number
          top_location_id: string
          total_spent: number
          vacation_bookings: number
          vacation_share: number
          vehicle_brand: string
          vehicle_color: string
          vehicle_model: string
          vehicle_origin: string
          weekend_share: number
        }[]
      }
      marketing_contact_rfm: {
        Args: { p_location_ids?: string[]; p_window_days?: number }
        Returns: {
          contact_key: string
          eligible: boolean
          f_score: number
          m_score: number
          r_score: number
          rfm_cell: string
          rfm_segment: string
        }[]
      }
      marketing_conversion_funnel: {
        Args: { p_from: string; p_location_ids?: string[]; p_to: string }
        Returns: Json
      }
      marketing_cost_basis: { Args: Record<PropertyKey, never>; Returns: Json }
      marketing_cost_overview: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      marketing_delete_email_model: {
        Args: { p_actor?: Json; p_model_id: string }
        Returns: undefined
      }
      marketing_delete_segment: {
        Args: { p_actor?: Json; p_segment_id: string }
        Returns: undefined
      }
      marketing_discoveries: {
        Args: { p_location_ids?: string[]; p_window_days?: number }
        Returns: Json
      }
      marketing_dispatch_config: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      marketing_due_enrollments: {
        Args: { p_campaign_id: string; p_limit?: number }
        Returns: {
          contact_id: string
          contact_key: string
          current_node_id: string
          display_name: string
          doc: Json
          email: string
          email_consent: boolean
          email_suppressed: boolean
          enrollment_id: string
          phone: string
          status: Database["public"]["Enums"]["marketing_enrollment_status"]
          whatsapp_consent: boolean
          whatsapp_suppressed: boolean
        }[]
      }
      marketing_enroll_campaign: {
        Args: { p_campaign_id: string }
        Returns: Json
      }
      marketing_eval_definition: {
        Args: { p_def: Json; p_doc: Json }
        Returns: boolean
      }
      marketing_eval_rule: {
        Args: { p_doc: Json; p_rule: Json }
        Returns: boolean
      }
      marketing_leads: {
        Args: {
          p_location_ids?: string[]
          p_pipeline_id?: string
          p_search?: string
        }
        Returns: {
          auto_synced: boolean
          avg_ticket: number
          booking_code: string
          booking_expires_at: string
          booking_id: string
          booking_status: string
          booking_total: number
          bookings_count: number
          cohort: string
          contact_id: string
          contact_key: string
          created_at: string
          custom: Json
          days_since_last: number
          display_name: string
          email: string
          growth_stage: string
          id: string
          location_id: string
          location_name: string
          owner_id: string
          phone: string
          pipeline_id: string
          sort_order: number
          source: string
          stage_changed_at: string
          stage_id: string
          stage_name: string
          subscription_candidate: boolean
          tags: string[]
          title: string
          total_spent: number
          value_cents: number
          vehicle_model: string
        }[]
      }
      marketing_link_click: {
        Args: { p_code: string; p_count?: boolean }
        Returns: string
      }
      marketing_login_address: {
        Args: { p_profile_id: string }
        Returns: {
          email: string
          phone: string
        }[]
      }
      marketing_message_open: {
        Args: { p_code: string; p_count?: boolean }
        Returns: boolean
      }
      marketing_move_lead: {
        Args: { p_lead_id: string; p_sort_order?: number; p_stage_id: string }
        Returns: undefined
      }
      marketing_phone_match_key: { Args: { p_phone: string }; Returns: string }
      marketing_profile_matrix: {
        Args: { p_location_ids?: string[] }
        Returns: Json
      }
      marketing_registrar_opt_in: {
        Args: { p_booking_code: string }
        Returns: undefined
      }
      marketing_require_manage: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      marketing_resolve_actor: { Args: { p_actor: Json }; Returns: Json }
      marketing_rfm_contacts: {
        Args: {
          p_limit?: number
          p_location_ids?: string[]
          p_segment: string
          p_window_days?: number
        }
        Returns: Json
      }
      marketing_rfm_overview: {
        Args: { p_location_ids?: string[]; p_window_days?: number }
        Returns: Json
      }
      marketing_rfm_window_days: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      marketing_run_audience_cap: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      marketing_run_expected_key: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      marketing_save_campaign: {
        Args: {
          p_actor?: Json
          p_campaign_id: string
          p_canvas?: Json
          p_location_ids?: string[]
          p_name: string
          p_segment_id: string
          p_send_cap?: number
        }
        Returns: string
      }
      marketing_save_email_model: {
        Args: {
          p_actor?: Json
          p_blocks: Json
          p_description: string
          p_model_id: string
          p_name: string
          p_preheader: string
          p_subject: string
        }
        Returns: string
      }
      marketing_save_segment: {
        Args: {
          p_actor?: Json
          p_definition: Json
          p_description?: string
          p_location_ids?: string[]
          p_name: string
          p_segment_id: string
        }
        Returns: string
      }
      marketing_scope_problem: {
        Args: { p_location_ids: string[] }
        Returns: string
      }
      marketing_segment_contacts: {
        Args: {
          p_definition: Json
          p_limit?: number
          p_location_ids?: string[]
        }
        Returns: {
          avg_ticket: number
          bookings_count: number
          cohort: string
          contact_key: string
          days_since_last: number
          display_name: string
          email: string
          growth_stage: string
          phone: string
          subscription_candidate: boolean
          total_spent: number
          vehicle_model: string
        }[]
      }
      marketing_segment_counts: {
        Args: { p_location_ids?: string[] }
        Returns: {
          reachable_email: number
          reachable_whatsapp: number
          segment_id: string
          total: number
        }[]
      }
      marketing_segment_fields: {
        Args: Record<PropertyKey, never>
        Returns: {
          grupo: string
          hint: string
          key: string
          kind: string
          label: string
          operators: string[]
          options: Json
        }[]
      }
      marketing_segment_operators: {
        Args: { p_kind: string }
        Returns: string[]
      }
      marketing_segment_preview: {
        Args: {
          p_definition: Json
          p_limit?: number
          p_location_ids?: string[]
        }
        Returns: Json
      }
      marketing_segment_summaries: {
        Args: { p_items: Json; p_location_ids?: string[] }
        Returns: Json
      }
      marketing_set_campaign_status: {
        Args: { p_actor?: Json; p_campaign_id: string; p_status: string }
        Returns: undefined
      }
      marketing_set_dispatch_config: {
        Args: {
          p_actor?: Json
          p_daily_cap?: number
          p_email_from?: string
          p_run_cap?: number
          p_test_phones?: string
          p_test_recipient?: string
        }
        Returns: Json
      }
      marketing_set_dispatch_enabled: {
        Args: { p_actor?: Json; p_enabled: boolean; p_reason: string }
        Returns: Json
      }
      marketing_simulate_campaign: {
        Args: { p_campaign_id: string; p_limit?: number }
        Returns: Json
      }
      marketing_slug: {
        Args: { p_name: string; p_table: string }
        Returns: string
      }
      marketing_stage_for_booking: {
        Args: { p_status: Database["public"]["Enums"]["booking_status"] }
        Returns: string
      }
      marketing_sync_contacts: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      marketing_test_addresses: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      marketing_test_phones_masked: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      marketing_trend: {
        Args: {
          p_from?: string
          p_granularity?: string
          p_location_ids?: string[]
          p_to?: string
        }
        Returns: Json
      }
      marketing_upsert_lead_for_booking: {
        Args: {
          p_booking: Omit<
            Database["public"]["Tables"]["booking"]["Row"],
            Database["public"]["Tables"]["booking"]["ComputedFields"]
          >
        }
        Returns: undefined
      }
      marketing_validate_definition: {
        Args: { p_def: Json; p_path?: string }
        Returns: string[]
      }
      marketing_vehicle_brand: { Args: { p_model: string }; Returns: string }
      marketing_vehicle_origin: { Args: { p_model: string }; Returns: string }
      marketing_whatsapp_opt_out: {
        Args: { p_actor?: Json; p_phone: string }
        Returns: Json
      }
      marketing_whatsapp_status_apply: {
        Args: { p_statuses: Json }
        Returns: Json
      }
      match_knowledge: {
        Args: {
          p_destination_id?: string
          p_k?: number
          p_location_id?: string
          p_query_embedding: string
        }
        Returns: {
          chunk_index: number
          content: string
          destination_id: string
          location_id: string
          scope: Database["public"]["Enums"]["faq_scope"]
          similarity: number
          source_id: string
          source_type: string
        }[]
      }
      match_operator_knowledge: {
        Args: { p_k?: number; p_query_embedding: string }
        Returns: {
          category: string
          chunk_index: number
          content: string
          similarity: number
          source_id: string
          title: string
        }[]
      }
      member_has_scope: {
        Args: { p_company_id: string; p_scope: string }
        Returns: boolean
      }
      merge_accounts: {
        Args: { p_loser: string; p_survivor: string }
        Returns: Json
      }
      merge_preview: { Args: { p_loser: string }; Returns: Json }
      min_stay_label: {
        Args: {
          p_unit: Database["public"]["Enums"]["minimum_stay_unit"]
          p_value: number
        }
        Returns: string
      }
      min_stay_satisfied: {
        Args: {
          p_days: number
          p_total_minutes: number
          p_unit: Database["public"]["Enums"]["minimum_stay_unit"]
          p_value: number
        }
        Returns: boolean
      }
      my_booking_notifications: {
        Args: { p_booking_codes: string[] }
        Returns: {
          booking_code: string
          channel: string
          event: string
          sent_at: string
          status: string
        }[]
      }
      my_commission_channels: { Args: { p_company_id: string }; Returns: Json }
      my_platform_scopes: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      nearest_destination: {
        Args: { p_lat: number; p_lng: number; p_max_km?: number }
        Returns: string
      }
      nearest_destination_point: {
        Args: { p_destination_id: string; p_lat: number; p_lng: number }
        Returns: string
      }
      onboarding_assert_editable: {
        Args: { p_company_id: string }
        Returns: undefined
      }
      onboarding_bump_step: {
        Args: { p_company_id: string; p_step: number }
        Returns: undefined
      }
      onboarding_publish: { Args: { p_company_id: string }; Returns: undefined }
      onboarding_set_addons: {
        Args: { p_company_id: string; p_items: Json; p_location_id: string }
        Returns: undefined
      }
      onboarding_set_parking_types: {
        Args: { p_company_id: string; p_items: Json; p_location_id: string }
        Returns: undefined
      }
      onboarding_set_pricing: {
        Args: {
          p_company_id: string
          p_location_parking_type_id: string
          p_strategy: string
          p_tiers: Json
        }
        Returns: undefined
      }
      onboarding_submit: { Args: { p_company_id: string }; Returns: undefined }
      onboarding_update_company: {
        Args: {
          p_company_id: string
          p_legal_name?: string
          p_logo_url?: string
          p_name: string
          p_tax_id?: string
        }
        Returns: undefined
      }
      onboarding_upsert_location: {
        Args: {
          p_address?: string
          p_company_id: string
          p_destination_id?: string
          p_email?: string
          p_has_shuttle?: boolean
          p_latitude?: number
          p_location_id: string
          p_longitude?: number
          p_name: string
          p_phone?: string
          p_photos?: Json
          p_reservation_policy?: string
          p_timezone?: string
        }
        Returns: string
      }
      onboarding_upsert_payout_account: {
        Args: { p_account: Json; p_company_id: string }
        Returns: undefined
      }
      open_support_ticket_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      operator_accept_contract: {
        Args: { p_company_id: string; p_version: string }
        Returns: Json
      }
      operator_api_usage: {
        Args: { p_company_id: string; p_limit?: number; p_since?: string }
        Returns: Json
      }
      operator_assist_resolve: { Args: { p_token_hash: string }; Returns: Json }
      operator_assistant_liberado: {
        Args: { p_company_id: string }
        Returns: boolean
      }
      operator_booking_by_code: {
        Args: { p_code: string; p_items?: boolean; p_only_active?: boolean }
        Returns: Json
      }
      operator_booking_facts: {
        Args: {
          p_from: string
          p_location_ids?: string[]
          p_statuses?: string[]
          p_to?: string
          p_to_inclusive?: boolean
        }
        Returns: {
          check_in_at: string
          check_out_at: string
          created_at: string
          created_via_api_key_id: string
          location_id: string
          status: string
        }[]
      }
      operator_bookings_by_ids: { Args: { p_ids: string[] }; Returns: Json }
      operator_create_api_key: {
        Args: {
          p_company_id: string
          p_environment: string
          p_expires_at?: string
          p_name: string
          p_scopes: string[]
        }
        Returns: Json
      }
      operator_day_agenda: {
        Args: {
          p_from: string
          p_location_ids?: string[]
          p_statuses?: string[]
          p_to: string
        }
        Returns: Json
      }
      operator_delete_addon: {
        Args: { p_add_on_service_id: string }
        Returns: undefined
      }
      operator_delete_coupon: {
        Args: { p_coupon_id: string }
        Returns: undefined
      }
      operator_delete_discount: {
        Args: { p_discount_rule_id: string }
        Returns: undefined
      }
      operator_list_api_keys: { Args: { p_company_id: string }; Returns: Json }
      operator_location_occupancy: {
        Args: { p_from: string; p_location_id: string; p_to: string }
        Returns: {
          blocked: boolean
          booked_count: number
          capacity: number
          date: string
          external_booked_count: number
          location_parking_type_id: string
          parking_type_name: string
        }[]
      }
      operator_record_flight_checkout: {
        Args: {
          p_actual_check_out_at: string
          p_booking_id: string
          p_note?: string
          p_overage_charged_cents?: number
        }
        Returns: Json
      }
      operator_recoverable_bookings: {
        Args: { p_company_id: string; p_export?: boolean }
        Returns: {
          attempts: number
          booking_id: string
          check_in_at: string
          check_out_at: string
          code: string
          created_at: string
          customer_email: string
          customer_name: string
          customer_phone: string
          days: number
          location_name: string
          origin: string
          parking_type: string
          stopped_at: string
          total_amount: number
        }[]
      }
      operator_respond_review: {
        Args: { p_response: string; p_review_id: string }
        Returns: undefined
      }
      operator_revoke_api_key: {
        Args: { p_api_key_id: string }
        Returns: undefined
      }
      operator_rotate_api_key: { Args: { p_api_key_id: string }; Returns: Json }
      operator_set_booking_status: {
        Args: {
          p_booking_id: string
          p_checked_in_at?: string
          p_checked_out_at?: string
          p_notes?: string
          p_set_notes?: boolean
          p_status: string
        }
        Returns: undefined
      }
      operator_set_coupon_active: {
        Args: { p_coupon_id: string; p_is_active: boolean }
        Returns: undefined
      }
      operator_set_date_blocked: {
        Args: {
          p_blocked: boolean
          p_date: string
          p_location_parking_type_id: string
        }
        Returns: undefined
      }
      operator_set_discount_active: {
        Args: { p_discount_rule_id: string; p_is_active: boolean }
        Returns: undefined
      }
      operator_set_location_addon: {
        Args: {
          p_add_on_service_id: string
          p_is_active: boolean
          p_location_id: string
          p_price_override: number
        }
        Returns: undefined
      }
      operator_set_location_amenities: {
        Args: { p_codes: string[]; p_location_id: string }
        Returns: undefined
      }
      operator_set_pricing: {
        Args: {
          p_base_price: number
          p_location_parking_type_id: string
          p_old_tiers?: Json
          p_rule: Json
          p_tiers?: Json
        }
        Returns: undefined
      }
      operator_set_revenue_goal: {
        Args: { p_company_id: string; p_goal_cents: number }
        Returns: undefined
      }
      operator_update_api_key_scopes: {
        Args: { p_api_key_id: string; p_scopes: string[] }
        Returns: undefined
      }
      operator_upsert_addon: {
        Args: {
          p_base_price: number
          p_code: string
          p_company_id: string
          p_description: string
          p_id: string
          p_is_active: boolean
          p_name: string
          p_sort_order: number
        }
        Returns: string
      }
      operator_upsert_coupon: {
        Args: {
          p_code: string
          p_company_id: string
          p_description: string
          p_discount_type: string
          p_discount_value: number
          p_id: string
          p_is_active: boolean
          p_max_uses: number
          p_min_amount: number
          p_min_days: number
          p_parking_type_ids: string[]
          p_per_user_limit: number
          p_sort_order: number
          p_valid_from: string
          p_valid_until: string
        }
        Returns: string
      }
      operator_upsert_discount: {
        Args: {
          p_advance_days: number
          p_allow_coupon_stack: boolean
          p_company_id: string
          p_description: string
          p_discount_type: string
          p_discount_value: number
          p_id: string
          p_is_active: boolean
          p_location_id: string
          p_min_amount: number
          p_min_days: number
          p_name: string
          p_parking_type_ids: string[]
          p_priority: number
          p_sort_order: number
          p_valid_from: string
          p_valid_until: string
        }
        Returns: string
      }
      otp_request_allowed: {
        Args: { p_identifier_hash: string; p_ip?: string }
        Returns: boolean
      }
      otp_request_gate: {
        Args: { p_identifier_hash: string; p_ip?: string }
        Returns: string
      }
      otp_verify_allowed: {
        Args: { p_identifier_hash: string; p_ip?: string }
        Returns: boolean
      }
      partner_account_statement:
        | {
            Args: { p_company_id: string; p_from: string; p_to: string }
            Returns: Json
          }
        | {
            Args: {
              p_company_id: string
              p_from: string
              p_kinds?: string[]
              p_limit: number
              p_offset: number
              p_search?: string
              p_to: string
            }
            Returns: Json
          }
      partner_booking_payables: {
        Args: { p_booking_id: string }
        Returns: Json
      }
      partner_contract_current: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      partner_daily_digest: {
        Args: { p_day: string }
        Returns: {
          company_id: string
          company_name: string
          entradas: Json
          novas: Json
          saidas: Json
        }[]
      }
      partner_digest_expected_key: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      partner_digest_recipients: {
        Args: { p_company_id: string }
        Returns: string[]
      }
      partner_fee_table: { Args: { p_company_id: string }; Returns: Json }
      payment_charge_lock_claim: {
        Args: { p_booking_id: string; p_ttl_seconds?: number }
        Returns: string
      }
      payment_charge_lock_release: {
        Args: { p_booking_id: string; p_token: string }
        Returns: boolean
      }
      payment_partner_card_fee_cents: {
        Args: {
          p_anticipation_movepark_cents: number
          p_anticipation_partner_cents: number
          p_gateway_fee_cents: number
          p_split: Json
        }
        Returns: number
      }
      payment_partner_fee_cents: {
        Args: {
          p_anticipation_movepark_cents: number
          p_anticipation_partner_cents: number
          p_anticipation_payer: string
          p_gateway_fee_cents: number
          p_split: Json
        }
        Returns: number
      }
      payment_partner_refund_ratio: {
        Args: {
          p_amount: number
          p_dc_partner_frac: number
          p_dc_refunded_cents: number
          p_refunded: number
        }
        Returns: number
      }
      payout_auto_day: { Args: { p_company_id: string }; Returns: number }
      payout_auto_due: {
        Args: { p_today: string }
        Returns: {
          company_id: string
          scheduled_for: string
        }[]
      }
      payout_auto_enabled: { Args: { p_company_id: string }; Returns: boolean }
      payout_auto_expected_key: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      payout_auto_forecast: { Args: { p_company_id: string }; Returns: Json }
      payout_auto_min_cents: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      payout_auto_run_at: { Args: { p_day: string }; Returns: string }
      payout_balance: {
        Args: { p_company_id: string; p_provider?: string }
        Returns: Json
      }
      payout_debt_cents: {
        Args: { p_company_id: string; p_provider?: string }
        Returns: number
      }
      payout_debt_lines: {
        Args: { p_company_id: string; p_provider?: string }
        Returns: Json
      }
      payout_debt_overview: { Args: { p_provider?: string }; Returns: Json }
      payout_debt_reserve: {
        Args: {
          p_company_id: string
          p_floor_cents?: number
          p_max_cents: number
          p_provider?: string
        }
        Returns: {
          amount_cents: number
          reservation_id: string
        }[]
      }
      payout_debt_settle: {
        Args: {
          p_amount_cents: number
          p_company_id: string
          p_kind: string
          p_note?: string
          p_provider?: string
        }
        Returns: string
      }
      payout_fee_credit_cents: {
        Args: { p_company_id: string; p_provider?: string }
        Returns: number
      }
      payout_fee_credit_reserve: {
        Args: { p_company_id: string; p_max_cents: number; p_provider?: string }
        Returns: {
          amount_cents: number
          reservation_id: string
        }[]
      }
      payout_next_auto_at: {
        Args: { p_company_id: string; p_from?: string }
        Returns: string
      }
      payout_owed_cents: {
        Args: { p_company_id: string; p_provider?: string }
        Returns: number
      }
      payout_owed_overview: { Args: { p_provider?: string }; Returns: Json }
      payout_refund_manual_mark_paid: {
        Args: { p_id: string; p_note?: string }
        Returns: undefined
      }
      payout_release_days: { Args: { p_company_id: string }; Returns: number }
      payout_sale_released: {
        Args: {
          p_at: string
          p_days: number
          p_paid_at: string
          p_partner_release_at: string
        }
        Returns: boolean
      }
      payout_statement: {
        Args: {
          p_company_id?: string
          p_from: string
          p_include_lines?: boolean
          p_to: string
        }
        Returns: Json
      }
      payout_transfer_request: {
        Args: {
          p_amount_cents: number
          p_company_id: string
          p_provider?: string
        }
        Returns: Json
      }
      payout_transferred_cents: {
        Args: { p_company_id: string; p_provider?: string }
        Returns: number
      }
      payout_withdrawable: { Args: { p_company_id: string }; Returns: Json }
      preco_pesquisado_fresco: {
        Args: { p_hoje?: string; p_researched_at: string }
        Returns: boolean
      }
      price_research_apply_row: {
        Args: {
          p_actor: string
          p_id: string
          p_note: string
          p_published_by: string
        }
        Returns: undefined
      }
      price_research_auto_apply: { Args: { p_id: string }; Returns: undefined }
      price_research_failure_is_permanent: {
        Args: { p_kind: string }
        Returns: boolean
      }
      price_research_housekeeping: {
        Args: { p_pending_days?: number }
        Returns: number
      }
      price_table_snapshot: {
        Args: {
          p_booked_days: number
          p_company_slug: string
          p_location_slug: string
          p_pt_code: string
        }
        Returns: Json
      }
      pricing_rule_fingerprint: { Args: { p_rule_id: string }; Returns: Json }
      pricing_schedule_apply_due: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      pricing_schedule_cancel: { Args: { p_id: string }; Returns: undefined }
      pricing_schedule_create: {
        Args: {
          p_base_price: number
          p_effective_date: string
          p_location_parking_type_id: string
          p_minimum_stay_days?: number
          p_old_tiers?: Json
          p_rule: Json
          p_tiers?: Json
        }
        Returns: string
      }
      prospect_default_public_slug: {
        Args: { p_destination_id: string; p_self?: string; p_slug: string }
        Returns: string
      }
      prospect_goal_bounds: {
        Args: { p_day: string; p_period: string }
        Returns: Record<string, unknown>
      }
      prospect_goal_config: {
        Args: Record<PropertyKey, never>
        Returns: Record<string, unknown>
      }
      prospect_public_path: {
        Args: {
          p: Omit<
            Database["public"]["Tables"]["prospect_location"]["Row"],
            Database["public"]["Tables"]["prospect_location"]["ComputedFields"]
          >
        }
        Returns: string
      }
      prospect_redirect_target: {
        Args: { p_destination_slug: string; p_slug: string }
        Returns: {
          permanent: boolean
          target: string
        }[]
      }
      prospect_researched_sources: {
        Args: Record<PropertyKey, never>
        Returns: {
          destination_name: string
          destination_public_slug: string
          destination_short_name: string
          destination_slug: string
          prospect_id: string
          research_source: string
          research_source_type: string
          researched_at: string
        }[]
      }
      prospect_responsible_eligible: {
        Args: { p_user_id: string }
        Returns: boolean
      }
      prospect_status_label: {
        Args: { p_status: Database["public"]["Enums"]["prospect_status"] }
        Returns: string
      }
      public_coupon_offers: { Args: Record<PropertyKey, never>; Returns: Json }
      public_slug_reservado: { Args: { p_slug: string }; Returns: boolean }
      publish_legal_document: {
        Args: { p_content: string; p_slug: string }
        Returns: Json
      }
      purge_google_place_snapshots: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      quote_booking: {
        Args: {
          p_add_on_ids?: string[]
          p_check_in_at: string
          p_check_out_at: string
          p_coupon_code?: string
          p_fare_tier?: Database["public"]["Enums"]["fare_tier"]
          p_has_pcd?: boolean
          p_location_parking_type_id: string
          p_passenger_count?: number
        }
        Returns: Json
      }
      quote_booking_for_agent: {
        Args: {
          p_add_on_ids?: string[]
          p_api_key_id: string
          p_check_in_at: string
          p_check_out_at: string
          p_fare_tier?: Database["public"]["Enums"]["fare_tier"]
          p_has_pcd?: boolean
          p_location_parking_type_id: string
          p_passenger_count?: number
        }
        Returns: Json
      }
      recipient_anticipation_expected_key: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      recompute_membership: {
        Args: { p_profile_id: string }
        Returns: undefined
      }
      reconcile_confirmations_expected_key: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      reconcile_gateway_fees_expected_key: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      reconcile_payout_transfers_expected_key: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      reconcile_pending_charges_expected_key: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      reconcile_refunds_expected_key: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      record_login_channel: { Args: { p_channel: string }; Returns: undefined }
      record_terms_acceptance: {
        Args: { p_booking_id: string; p_ip?: string }
        Returns: Json
      }
      recovery_phone_key: { Args: { p_phone: string }; Returns: string }
      redeem_referral_code: { Args: { p_code: string }; Returns: Json }
      referral_reward_amount: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      release_booking_capacity: {
        Args: { p_booking_id: string }
        Returns: undefined
      }
      remove_coupon_from_booking: {
        Args: { p_booking_id: string }
        Returns: Json
      }
      renew_booking_hold: { Args: { p_booking_id: string }; Returns: Json }
      reprice_booking_dates: {
        Args: {
          p_booking_id: string
          p_check_in: string
          p_check_out: string
          p_extension?: boolean
        }
        Returns: Json
      }
      resolve_commission: {
        Args: {
          p_at?: string
          p_clicked_at: string
          p_company_id: string
          p_origin: string
          p_referrer?: string
          p_utm_source: string
        }
        Returns: Json
      }
      review_recompute_location: {
        Args: { p_location_id: string }
        Returns: undefined
      }
      review_request_expected_key: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      seo_label_primary: { Args: { p_label: string }; Returns: string }
      set_booking_addons: {
        Args: { p_add_on_ids: string[]; p_code: string }
        Returns: Json
      }
      set_company_anticipation: {
        Args: { p_company_id: string; p_fee_payer: string }
        Returns: Json
      }
      set_company_installments: {
        Args: {
          p_company_id: string
          p_installments_interest_free: number
          p_installments_max: number
        }
        Returns: Json
      }
      set_company_take_rate: {
        Args: { p_company_id: string; p_take_rate_bps: number }
        Returns: Json
      }
      set_email_hint: { Args: { p_email: string }; Returns: undefined }
      set_my_ui_preference: {
        Args: { p_key: string; p_value: Json }
        Returns: Json
      }
      set_phone_hint: { Args: { p_phone: string }; Returns: undefined }
      simulate_price: {
        Args: {
          p_company: string
          p_days?: number
          p_location?: string
          p_parking_type?: string
        }
        Returns: Json
      }
      simulate_pricing_draft: {
        Args: { p_days?: number[]; p_rule: Json; p_tiers?: Json }
        Returns: Json
      }
      site_rebuild_decision: { Args: { p_now?: string }; Returns: Json }
      site_rebuild_health: { Args: { p_now?: string }; Returns: Json }
      slugify: { Args: { p_text: string }; Returns: string }
      social_post_approve: {
        Args: { p_expected_updated_at: string; p_id: string }
        Returns: undefined
      }
      social_post_day_taken: {
        Args: { p_at: string; p_id: string }
        Returns: boolean
      }
      social_post_publish_now: {
        Args: { p_expected_updated_at: string; p_id: string }
        Returns: undefined
      }
      social_post_reject: {
        Args: { p_id: string; p_reason: string }
        Returns: undefined
      }
      social_post_reschedule: {
        Args: { p_at: string; p_id: string }
        Returns: undefined
      }
      social_post_set_placements: {
        Args: {
          p_expected_updated_at: string
          p_id: string
          p_placements: string[]
        }
        Returns: undefined
      }
      split_person_name: {
        Args: { p_full: string }
        Returns: {
          first_name: string
          last_name: string
        }[]
      }
      split_rule_is_partner: { Args: { r: Json }; Returns: boolean }
      submit_partner_lead: {
        Args: {
          p_city?: string
          p_company_name: string
          p_contact_email: string
          p_contact_name: string
          p_contact_phone: string
          p_contact_role?: string
          p_estimated_spots?: number
          p_message?: string
          p_prospect_location_id?: string
          p_referrer?: string
          p_state?: string
          p_tax_id?: string
          p_utm_campaign?: string
          p_utm_medium?: string
          p_utm_source?: string
        }
        Returns: string
      }
      submit_review: {
        Args: {
          p_access: number
          p_booking_id: string
          p_cleanliness: number
          p_comment: string
          p_rating: number
          p_service: number
          p_value: number
        }
        Returns: string
      }
      support_ticket_close_by_thread: {
        Args: { p_actor: string; p_thread: string }
        Returns: number
      }
      support_ticket_code: { Args: Record<PropertyKey, never>; Returns: string }
      tax_document_is_valid: { Args: { p_value: string }; Returns: boolean }
      team_assist_resolve: { Args: { p_token_hash: string }; Returns: Json }
      team_daily_digest: { Args: { p_day: string }; Returns: Json }
      team_digest_expected_key: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      team_digest_numbers: { Args: { p_day: string }; Returns: Json }
      team_digest_window: {
        Args: { p_day: string }
        Returns: Record<string, unknown>
      }
      unit_public_name: {
        Args: { p_brand: string; p_destination_id: string }
        Returns: string
      }
      url_legacy_map: {
        Args: Record<PropertyKey, never>
        Returns: {
          legacy_path: string
          permanent: boolean
          target_path: string
        }[]
      }
      validate_coupon: {
        Args: {
          p_check_in_at: string
          p_check_out_at: string
          p_code: string
          p_location_parking_type_id: string
        }
        Returns: Json
      }
      validate_coupon_public: {
        Args: {
          p_check_in_at: string
          p_check_out_at: string
          p_code: string
          p_location_parking_type_id: string
        }
        Returns: Json
      }
      wallet_credit_enabled: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      wallet_credit_expires_at: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      wl_agent_mapping: { Args: { p_include_hub?: boolean }; Returns: Json }
      wl_booking_action_context: {
        Args: { p_action: string; p_wl_booking_id: string }
        Returns: Json
      }
      wl_booking_actions_enabled: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      wl_booking_apply_page: {
        Args: {
          p_company_id: string
          p_next_after_id: number
          p_next_updated_since: string
          p_rows: Json
        }
        Returns: Json
      }
      wl_booking_detail: { Args: { p_id: string }; Returns: Json }
      wl_booking_hub_status: {
        Args: { p_attendance: string; p_check_out_at: string; p_status: string }
        Returns: string
      }
      wl_booking_import_enabled: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      wl_booking_import_policy: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      wl_booking_my_actions: { Args: { p_company_id: string }; Returns: Json }
      wl_booking_record_action: {
        Args: {
          p_action: string
          p_attendance_status?: string
          p_http_status: number
          p_license_plate?: string
          p_message: string
          p_request: Json
          p_requested_by: string
          p_result: string
          p_result_code: string
          p_wl_booking_id: string
        }
        Returns: undefined
      }
      wl_booking_search_ids: {
        Args: { p_busca: string; p_placa: string }
        Returns: string[]
      }
      wl_booking_status: { Args: { p_code: string }; Returns: string }
      wl_booking_sync_fail: {
        Args: { p_company_id: string; p_error: string }
        Returns: undefined
      }
      wl_company_config: {
        Args: { p_company_id: string }
        Returns: {
          wl_domain: string
          wl_sync_enabled: boolean
          wl_tenant_key: string
        }[]
      }
      wl_delivery_claim: {
        Args: { p_lease?: string; p_limit?: number }
        Returns: {
          attempts: number
          event_id: string
          id: string
          max_attempts: number
          operation: string
          payload: Json
          wl_domain: string
          wl_sync_enabled: boolean
          wl_tenant_key: string
        }[]
      }
      wl_delivery_retry: { Args: { p_id: string }; Returns: boolean }
      wl_enqueue_dates_changed: {
        Args: { p_booking_id: string }
        Returns: undefined
      }
      wl_external_id: { Args: { p_booking_id: string }; Returns: string }
      wl_integration_health: { Args: { p_now?: string }; Returns: Json }
      wl_local_date: { Args: { p_at: string }; Returns: string }
      wl_mirror_apply_pricing: {
        Args: {
          p_anomalies?: Json
          p_calls?: number
          p_location_parking_type_id: string
          p_minimum_days?: number
          p_rule: Json
          p_tiers: Json
        }
        Returns: Json
      }
      wl_mirror_flag_divergence: {
        Args: { p_detail: Json; p_location_parking_type_id: string }
        Returns: undefined
      }
      wl_mirror_flag_error: {
        Args: { p_location_parking_type_id: string; p_message: string }
        Returns: undefined
      }
      wl_mirror_trigger: {
        Args: { p_location_parking_type_id: string }
        Returns: Json
      }
      wl_plate_key: { Args: { p_plate: string }; Returns: string }
      wl_public_host: { Args: { p_domain: string }; Returns: string }
      wl_reconcile_apply: {
        Args: { p_lpt_id: string; p_rows: Json }
        Returns: number
      }
      wl_reconcile_fail: {
        Args: { p_error: string; p_lpt_id: string }
        Returns: undefined
      }
      wl_revenue: {
        Args: {
          p_company_ids?: string[]
          p_date_field?: string
          p_from: string
          p_location_ids?: string[]
          p_to: string
        }
        Returns: Json
      }
      wl_slug_safe: { Args: { p_slug: string }; Returns: boolean }
      wl_visible_company_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
    }
    Enums: {
      booking_item_type: "parking" | "add_on"
      booking_modification_type:
        | "cancel"
        | "date_change"
        | "vehicle_change"
        | "fare_upgrade"
        | "refund"
        | "status_change"
      booking_status:
        | "pending"
        | "confirmed"
        | "checked_in"
        | "completed"
        | "cancelled"
        | "expired"
        | "no_show"
      company_role:
        | "owner"
        | "operator"
        | "manager"
        | "finance"
        | "operator_amounts"
      content_locale: "en" | "es"
      coupon_audience:
        | "code_only"
        | "public"
        | "first_purchase"
        | "second_purchase"
        | "winback"
      coupon_funding: "platform" | "company"
      discount_type: "percent" | "fixed"
      entity_status: "active" | "inactive" | "suspended"
      faq_scope: "global" | "location" | "destination"
      fare_tier: "basica" | "flex" | "superflex"
      marketing_campaign_status:
        | "draft"
        | "scheduled"
        | "running"
        | "paused"
        | "done"
        | "archived"
      marketing_channel: "email" | "whatsapp"
      marketing_cohort:
        | "lead"
        | "primeira_compra"
        | "recorrente"
        | "campeao"
        | "sazonal_ferias"
        | "em_risco"
        | "inativo"
      marketing_enrollment_status:
        | "active"
        | "waiting"
        | "completed"
        | "exited"
        | "failed"
      marketing_growth_stage:
        | "aquisicao"
        | "ativacao"
        | "retencao"
        | "reativacao"
      marketing_message_status:
        | "queued"
        | "sent"
        | "failed"
        | "skipped"
        | "suppressed"
      minimum_stay_unit: "minutes" | "hours" | "days" | "months"
      onboarding_status:
        | "pending_review"
        | "approved"
        | "in_progress"
        | "active"
        | "rejected"
      payment_status:
        | "pending"
        | "authorized"
        | "paid"
        | "refunded"
        | "failed"
        | "cancelled"
      payout_recipient_status:
        | "draft"
        | "pending"
        | "action_required"
        | "active"
        | "refused"
        | "suspended"
      payout_withdrawal_status:
        | "created"
        | "processing"
        | "paid"
        | "failed"
        | "canceled"
      prospect_status:
        | "novo"
        | "primeiro_contato"
        | "reuniao"
        | "proposta_enviada"
        | "em_negociacao"
        | "ganho"
        | "perdido"
      social_post_kind: "image" | "carousel" | "reel"
      social_post_status:
        | "pending_review"
        | "approved"
        | "publishing"
        | "published"
        | "failed"
        | "rejected"
        | "overdue"
      user_role: "hub_admin" | "company_operator" | "customer"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      booking_item_type: ["parking", "add_on"],
      booking_modification_type: [
        "cancel",
        "date_change",
        "vehicle_change",
        "fare_upgrade",
        "refund",
        "status_change",
      ],
      booking_status: [
        "pending",
        "confirmed",
        "checked_in",
        "completed",
        "cancelled",
        "expired",
        "no_show",
      ],
      company_role: [
        "owner",
        "operator",
        "manager",
        "finance",
        "operator_amounts",
      ],
      content_locale: ["en", "es"],
      coupon_audience: [
        "code_only",
        "public",
        "first_purchase",
        "second_purchase",
        "winback",
      ],
      coupon_funding: ["platform", "company"],
      discount_type: ["percent", "fixed"],
      entity_status: ["active", "inactive", "suspended"],
      faq_scope: ["global", "location", "destination"],
      fare_tier: ["basica", "flex", "superflex"],
      marketing_campaign_status: [
        "draft",
        "scheduled",
        "running",
        "paused",
        "done",
        "archived",
      ],
      marketing_channel: ["email", "whatsapp"],
      marketing_cohort: [
        "lead",
        "primeira_compra",
        "recorrente",
        "campeao",
        "sazonal_ferias",
        "em_risco",
        "inativo",
      ],
      marketing_enrollment_status: [
        "active",
        "waiting",
        "completed",
        "exited",
        "failed",
      ],
      marketing_growth_stage: [
        "aquisicao",
        "ativacao",
        "retencao",
        "reativacao",
      ],
      marketing_message_status: [
        "queued",
        "sent",
        "failed",
        "skipped",
        "suppressed",
      ],
      minimum_stay_unit: ["minutes", "hours", "days", "months"],
      onboarding_status: [
        "pending_review",
        "approved",
        "in_progress",
        "active",
        "rejected",
      ],
      payment_status: [
        "pending",
        "authorized",
        "paid",
        "refunded",
        "failed",
        "cancelled",
      ],
      payout_recipient_status: [
        "draft",
        "pending",
        "action_required",
        "active",
        "refused",
        "suspended",
      ],
      payout_withdrawal_status: [
        "created",
        "processing",
        "paid",
        "failed",
        "canceled",
      ],
      prospect_status: [
        "novo",
        "primeiro_contato",
        "reuniao",
        "proposta_enviada",
        "em_negociacao",
        "ganho",
        "perdido",
      ],
      social_post_kind: ["image", "carousel", "reel"],
      social_post_status: [
        "pending_review",
        "approved",
        "publishing",
        "published",
        "failed",
        "rejected",
        "overdue",
      ],
      user_role: ["hub_admin", "company_operator", "customer"],
    },
  },
} as const
