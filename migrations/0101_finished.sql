-- When somebody first checked a statement, or entered the day a letter was sent.
-- The mark stays when that is taken back. Only an owner can delete what has it.
alter table statement add column finished_at text;
alter table letter add column finished_at text;
create trigger statement_checked after update of state on statement when new.state = 'checked' and new.finished_at is null begin
  update statement set finished_at = coalesce(new.checked_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) where id = new.id;
end;
create trigger statement_added after insert on statement when new.state = 'checked' begin
  update statement set finished_at = coalesce(new.checked_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) where id = new.id;
end;
create trigger letter_sent after update of sent_on on letter when new.sent_on is not null and new.finished_at is null begin
  update letter set finished_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where id = new.id;
end;
create trigger letter_added after insert on letter when new.sent_on is not null begin
  update letter set finished_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where id = new.id;
end;

-- A statement as somebody checked it, kept when other lines are saved over it.
create table checked_statement (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  statement_id text not null references statement(id) on delete cascade,
  through text,
  total integer,
  lines text not null,
  checked_by text not null,
  checked_at text not null,
  changed_by text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index checked_statement_statement on checked_statement (workspace_id, statement_id, created_at);

-- A letter as it was sent, kept when somebody clears the day.
create table sent_letter (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  letter_id text not null references letter(id) on delete cascade,
  body text not null,
  sent_on text not null,
  tracking text not null,
  answered_on text,
  answer_note text not null,
  back_by text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index sent_letter_letter on sent_letter (workspace_id, letter_id, created_at);

-- records from before this change
update statement set state = state where state = 'checked';
update letter set sent_on = sent_on where sent_on is not null;
