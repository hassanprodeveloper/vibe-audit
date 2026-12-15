create schema private;
create table private.wallets (user_id uuid primary key, balance integer not null default 0);
