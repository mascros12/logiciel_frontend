export type SeasonGrade = 'high' | 'medium' | 'low';

export interface SeasonExtensionRequest {
  include_room_rates: boolean;
}

export interface SeasonExtensionItem {
  grade: SeasonGrade;
  start_date: string;
  end_date: string;
  net_daily_price: number | string | null;
  net_weekly_price: number | string | null;
}

export interface SeasonExtensionYear {
  year: number;
  /** El año ya tiene temporadas y se conserva intacto. */
  exists: boolean;
  source_year: number | null;
  items: SeasonExtensionItem[];
}

export interface SeasonExtension {
  years: SeasonExtensionYear[];
  new_count: number;
  skipped_count: number;
  room_rates_count: number;
  room_rates_created: number;
}
