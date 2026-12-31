-- A company the agency sells for, and the agreement's terms. Money is whole cents everywhere.
create table principal (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  name text not null,
  address text not null default '',
  contact text not null default '',
  -- The terms as the engine takes them (see src/engine/types.ts), and the agreement's own words beside each.
  terms text not null default '{}',
  words text not null default '{}',
  agreement_date text,
  agreement_file text,
  -- Filled in when the line ends.
  ended_on text,
  ended_by text check (ended_by in ('principal', 'agency')),
  notice_on text,
  notice_end text,
  handled_money integer not null default 0,
  law_state text,
  -- 1 only when a person said that every condition of that state's law is true.
  law_fits integer not null default 0,
  law_by text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index principal_workspace on principal (workspace_id, name);

create table quote (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  principal_id text not null references principal(id) on delete cascade,
  no text not null,
  customer text not null,
  product text not null default '',
  quoted_on text not null,
  amount integer not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create unique index quote_one on quote (principal_id, no);
create index quote_workspace on quote (workspace_id, quoted_on);

create table sales_order (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  principal_id text not null references principal(id) on delete cascade,
  no text not null,
  customer text not null,
  product text not null default '',
  placed_on text,
  amount integer not null,
  split real,
  cancelled_on text,
  quote_no text,
  note text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create unique index sales_order_one on sales_order (principal_id, no);
create index sales_order_workspace on sales_order (workspace_id, placed_on);

create table shipment (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  order_id text not null references sales_order(id) on delete cascade,
  shipped_on text not null,
  invoice text not null default '',
  amount integer not null,
  paid_on text
);
create index shipment_workspace on shipment (workspace_id);
create index shipment_order on shipment (order_id, shipped_on);

create table statement (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  principal_id text not null references principal(id) on delete cascade,
  state text not null check (state in ('draft', 'checked')),
  how text not null check (how in ('text', 'picture', 'table', 'typed')),
  file_id text,
  file_name text not null default '',
  file_hash text not null default '',
  -- The last day it covers, and the total it prints.
  through text,
  total integer,
  -- The rows and columns as read, and which column is which.
  grid text not null default '{}',
  columns text not null default '{}',
  pages text not null default '[]',
  checked_by text not null default '',
  checked_at text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index statement_workspace on statement (workspace_id, through);

create table statement_line (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  statement_id text not null references statement(id) on delete cascade,
  position integer not null,
  order_no text not null default '',
  invoice text not null default '',
  customer text not null default '',
  invoice_date text,
  sales integer,
  pct real,
  commission integer not null
);
create index statement_line_workspace on statement_line (workspace_id, statement_id, position);

-- What a person did about a shortfall, or decided about an order in a claim.
create table decision (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  principal_id text not null references principal(id) on delete cascade,
  kind text not null check (kind in ('short', 'claim')),
  key text not null,
  choice text not null check (choice in ('asked', 'settled', 'dropped', 'in', 'out')),
  note text not null default '',
  by_name text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create unique index decision_one on decision (principal_id, kind, key);
create index decision_workspace on decision (workspace_id);

-- A payment that came after the line ended, outside any statement.
create table payment (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  principal_id text not null references principal(id) on delete cascade,
  received_on text not null,
  amount integer not null,
  note text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index payment_workspace on payment (workspace_id, received_on);

-- A letter as sent. The words and the sums are kept as they were that day.
create table letter (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  principal_id text not null references principal(id) on delete cascade,
  dated text not null,
  body text not null,
  schedule text not null,
  owed integer not null,
  sent_on text,
  tracking text not null default '',
  answered_on text,
  answer_note text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index letter_workspace on letter (workspace_id, dated);
