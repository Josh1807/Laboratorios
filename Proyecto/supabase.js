import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

const supabaseUrl = "https://dditgzbvgcbgiiyaghhj.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRkaXRnemJ2Z2NiZ2lpeWFnaGhqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU2MjA2MjEsImV4cCI6MjExMTE5NjYyMX0.K46r47xI3ZS_iJlfsKT1h_qDNyAtDWnCYnmdAmgYZYM";

export const supabase = createClient(supabaseUrl, supabaseKey);