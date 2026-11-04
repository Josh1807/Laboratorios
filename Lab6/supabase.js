import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

const supabaseUrl = "https://bdgjjgymiwgeikxgwgya.supabase.co";
const supabaseKey = "sb_publishable_npvaoqczacPietmQY_j8vw_SHUcTm4S";

export const supabase = createClient(supabaseUrl, supabaseKey);

