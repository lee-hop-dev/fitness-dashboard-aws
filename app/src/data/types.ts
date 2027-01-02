// Shapes of the files the daily collector writes. Every field is optional,
// because Intervals.icu leaves out whatever a session or a day does not have.
type N = number | null | undefined;
type S = string | null | undefined;

export interface RawActivity {
  id?: string | number; activity_id?: string; type?: S; name?: S; source?: S; race?: boolean | null;
  start_date_local?: S; start_date?: S; moving_time?: N; elapsed_time?: N; distance?: N;
  icu_training_load?: N; icu_average_watts?: N; icu_weighted_avg_watts?: N; average_heartrate?: N; max_heartrate?: N;
  total_elevation_gain?: N; icu_intensity?: N; average_speed?: N; average_cadence?: N; calories?: N; strava_id?: S | number;
  icu_zone_times?: { id: string; secs: number }[] | null; icu_hr_zone_times?: number[] | null; pace_zone_times?: number[] | null;
  icu_ftp?: N; icu_weight?: N; icu_w_prime?: N;
  /** The coach's own field in Intervals.icu, "Race result". `race.ts` reads it. */
  RaceResult?: S;
}
export interface RawWellness {
  date?: S; id?: S; ctl?: N; atl?: N; rampRate?: N; hrv?: N; restingHR?: N; sleepSecs?: N; sleepScore?: N; weight?: N; ctlLoad?: N;
  sportInfo?: { type?: string; eftp?: N; wPrime?: N; pMax?: N }[] | null;
}
export interface RawCurveSet { list?: RawCurve[]; activities?: Record<string, { name?: S; start_date_local?: S }> }
export interface RawCurve {
  activity_id?: (string | null)[];
  id?: S; label?: S; secs?: number[]; distance?: number[]; values?: (number | null)[];
  start_date_local?: S; end_date_local?: S;
}
export interface RawSportSettings { types?: string[]; ftp?: N; threshold_pace?: N; lthr?: N; max_hr?: N }
export interface RawDashboard {
  generated_at?: string;
  activities?: { activities?: RawActivity[] };
  wellness?: { wellness?: RawWellness[] };
  weekly_tss?: { weekly_tss?: { week: string; total: number; sports?: Record<string, number> }[] };
  ytd?: { ytd?: Record<string, { count?: N; tss?: N; moving_time_s?: N; distance_m?: N; elevation_m?: N }>; year?: string };
  athlete?: { athlete_id?: string; profile?: { sportSettings?: RawSportSettings[] } };
  /** Best power in each ride at a few lengths, by session id. */
  ride_peaks?: { secs?: number[]; watts?: Record<string, (number | null)[]> } | null;
  power_curve?: RawCurveSet;
  pace_curve?: RawCurveSet;
}
export interface RawEvent {
  id?: number; name?: S; category?: S; type?: S; start_date_local?: S; description?: S;
  icu_training_load?: N; icu_intensity?: N; moving_time?: N; distance?: N;
}
export interface Segment {
  name?: S; distance?: N; distance_m?: N; time?: N; elapsed_time_s?: N; pr_rank?: N; kom_rank?: N; avg_power?: N; avg_hr?: N;
  avg_grade?: N; avg_cadence?: N; date?: S; activity_name?: S;
}
export interface RawSegments { cycling?: Segment[]; running?: Segment[] }
export interface Lap {
  lap?: number; type?: S; elapsed_s?: N; distance_m?: N; avg_watts?: N; np_watts?: N; avg_hr?: N; max_hr?: N;
  avg_cadence?: N; avg_speed?: N; zone?: N; label?: S; start_time?: N;
}
export type StreamKey = 'time' | 'watts' | 'cadence' | 'heartrate' | 'distance' | 'altitude' | 'fixed_altitude' | 'velocity_smooth';
export interface RawDetail extends RawActivity {
  sport_type?: S; athlete_max_hr?: N; icu_hr_zones?: number[] | null; icu_power_zones?: number[] | null;
  icu_variability_index?: N; icu_efficiency_factor?: N; icu_joules?: N; decoupling?: N; trimp?: N; polarization_index?: N;
  average_stride?: N; total_elevation_loss?: N; max_altitude?: N; max_speed?: N; device_name?: S; kudos_count?: N; strain_score?: N; lthr?: N;
  streams?: Partial<Record<StreamKey, (number | null)[]>> & { latlng?: [number, number][] };
  laps?: Lap[] | null; segments?: Segment[] | null;
}
