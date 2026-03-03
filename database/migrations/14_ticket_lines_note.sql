-- Ensure note column exists (for v18 line notes)
alter table ticket_lines
  add column if not exists note text;
