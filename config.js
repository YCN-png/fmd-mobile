// Connexion à l'hébergement Supabase.
// La clé « anon » est publique par conception : la sécurité vient des règles RLS de la base (supabase/schema.sql).
// Ne JAMAIS mettre ici la clé « service_role ».
window.FMD_CONFIG = {
  supabaseUrl: 'https://api.fmdistrib.fr',
  supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzk3ODY1MTg4LCJleHAiOjIxMTMyMjUxODh9.Ev4W20kRGr1ujW6e_1Lu-U_i55xGb_m9myozXjWxUgU',
};
