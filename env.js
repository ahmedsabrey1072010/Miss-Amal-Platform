// env.js - Central configuration & environment settings for Global Code and AI Academy
const ACADEMY_ENV = Object.freeze({
  APP_NAME: 'Global Code and AI Academy',
  SUPABASE_URL: 'https://hoddrxekayofbyqmoyyz.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_Z6u7TuaH-WhcweAyb2hsJg_X5pWJ6HS',
  STORAGE_BUCKET: 'academy-media',
  MAX_LOGIN_ATTEMPTS: 5,
  MAX_IMAGE_BYTES: 1.5 * 1024 * 1024,
  GRADES_LIST: Object.freeze([
    'الصف الأول الثانوي',
    'الصف الثاني الثانوي',
    'الصف الثالث الثانوي'
  ])
});

if (!ACADEMY_ENV.SUPABASE_URL || !ACADEMY_ENV.SUPABASE_ANON_KEY) {
  console.error('Missing Supabase configuration in env.js');
}

window.ACADEMY_ENV = ACADEMY_ENV;
